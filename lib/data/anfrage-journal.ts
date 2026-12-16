import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Idempotenz für Formular-Submits: Der Client schickt pro Submit einen
 * zufälligen Schlüssel ($schluessel) mit und journalisiert ihn lokal. Wird die
 * PWA während des Speicherns geschlossen, wiederholt der Client den Request
 * beim nächsten Öffnen – beansprucheAnfrage() erkennt am Schlüssel, ob der
 * Server ihn bereits ausgeführt hat, und verhindert so Doppelspeicherungen.
 *
 * Eine Beanspruchung ist nicht gleichbedeutend mit einem ausgeführten Write:
 * Der Schlüssel wird vor dem Write angelegt (abgeschlossen = false) und erst
 * nach dessen Erfolg abgeschlossen. Ein zweiter Aufruf mit demselben Schlüssel
 * meldet deshalb "laeuft" (weiter warten) statt fälschlich Erfolg – sonst
 * ginge ein Write verloren, den ein anderer Tab gerade ausführt oder der vor
 * dem Write abgebrochen wurde.
 *
 * Zugriff läuft über den Service-Role-Client: RLS ohne Policies hält die
 * Tabelle für anon/authenticated über die API geschlossen.
 */

/** Ergebnis einer Beanspruchung. */
type Beanspruchung =
	/** Erste Beanspruchung: Der Aufrufer darf den Write ausführen. */
	| "ausfuehren"
	/** Der Write wurde bereits vollständig ausgeführt (Replay -> Erfolg). */
	| "erledigt"
	/** Der Schlüssel ist beansprucht, aber (noch) nicht abgeschlossen. */
	| "laeuft";

/** Meldung für "laeuft": retryable, kein Erfolg, kein endgültiger Fehler. */
const LAEUFT_MELDUNG =
	"Diese Speicherung läuft noch. Bitte kurz warten und erneut versuchen.";

/**
 * Kurzform für Server-Actions: null = Write ausführen, sonst die fertige
 * Antwort für das Formular (Erfolg beim Replay, Warten bei offener
 * Beanspruchung).
 */
function beanspruchungsAntwort(
	beanspruchung: Beanspruchung,
): { success: true } | { message: string } | null {
	if (beanspruchung === "erledigt") return { success: true };
	if (beanspruchung === "laeuft") return { message: LAEUFT_MELDUNG };
	return null;
}

/** Liest den $schluessel aus einem FormData (oder null ohne Schlüssel). */
function anfrageSchluessel(formData: FormData): string | null {
	const wert = formData.get("$schluessel");
	return typeof wert === "string" && wert ? wert : null;
}

/**
 * Beansprucht den $schluessel aus dem FormData. Ohne Schlüssel (direkte
 * Aufrufe, Tests) wird immer "ausfuehren" geliefert.
 */
async function beansprucheAnfrage(formData: FormData): Promise<Beanspruchung> {
	const schluessel = anfrageSchluessel(formData);
	if (schluessel === null) return "ausfuehren";

	const supabase = createAdminClient();
	const { error } = await supabase
		.from("tb_anfrage_journal")
		.insert({ schluessel });

	if (!error) {
		await aufraeumen(supabase);
		return "ausfuehren";
	}

	// Unique-Verstoß: der Schlüssel existiert schon. Entscheidend ist, ob der
	// Write dazu abgeschlossen wurde – sonst ist er nur unterwegs.
	if (error.code !== "23505") {
		throw new Error(
			`Anfrage konnte nicht beansprucht werden: ${error.message}`,
		);
	}

	const { data, error: leseFehler } = await supabase
		.from("tb_anfrage_journal")
		.select("abgeschlossen")
		.eq("schluessel", schluessel)
		.maybeSingle();

	if (leseFehler) {
		throw new Error(
			`Anfrage-Status konnte nicht gelesen werden: ${leseFehler.message}`,
		);
	}

	return data?.abgeschlossen ? "erledigt" : "laeuft";
}

/**
 * Führt einen Schreibvorgang genau einmal pro $schluessel aus: Ein bereits
 * abgeschlossener Request heißt Erfolg, eine offene Beanspruchung heißt
 * Warten. Ein Fehler oder ein nicht geschriebener Lauf gibt die Beanspruchung
 * wieder frei.
 */
export async function mitAnfrage<
	T extends { success?: boolean; message?: string },
>(
	formData: FormData,
	schreibe: () => Promise<T>,
): Promise<T | { success: true } | { message: string }> {
	const beanspruchung = beanspruchungsAntwort(
		await beansprucheAnfrage(formData),
	);
	if (beanspruchung) return beanspruchung;

	try {
		const antwort = await schreibe();
		if (antwort.success) {
			await anfrageAbschliessen(formData);
		} else {
			await freigebenAnfrage(formData);
		}
		return antwort;
	} catch (e) {
		await freigebenAnfrage(formData);
		throw e;
	}
}

/**
 * Schließt eine Beanspruchung nach erfolgreichem Write ab: Weitere Aufrufe
 * mit demselben Schlüssel kehren dann als Erfolg zurück, ohne erneut zu
 * schreiben. Best effort – scheitert das Update, bleibt der Schlüssel
 * "laeuft" und ein Replay meldet Warten statt stillschweigend Erfolg.
 */
async function anfrageAbschliessen(formData: FormData): Promise<void> {
	const schluessel = anfrageSchluessel(formData);
	if (schluessel === null) return;
	try {
		await createAdminClient()
			.from("tb_anfrage_journal")
			.update({ abgeschlossen: true })
			.eq("schluessel", schluessel);
	} catch {
		// Best effort: Scheitert das Update, bleibt der Schlüssel "laeuft".
	}
}

/**
 * Macht die Beanspruchung nach einem fehlgeschlagenen Write rückgängig, damit
 * ein Retry nicht am eigenen, bereits verbrauchten Schlüssel scheitert.
 * Best effort: Bleibt der Schlüssel stehen, meldet der Retry "laeuft" – der
 * fehlgeschlagene Write wurde dem Benutzer bereits gemeldet.
 */
async function freigebenAnfrage(formData: FormData): Promise<void> {
	const schluessel = anfrageSchluessel(formData);
	if (schluessel === null) return;
	try {
		await createAdminClient()
			.from("tb_anfrage_journal")
			.delete()
			.eq("schluessel", schluessel);
	} catch {
		// Best effort: Bleibt der Schlüssel stehen, meldet ein Retry "laeuft".
	}
}

/**
 * Gelegentlich (ca. 1 von 100 Writes) alte Schlüssel aufräumen, damit das
 * Journal nicht unbegrenzt wächst. Nur abgeschlossene Einträge: Eine offene
 * Beanspruchung ist der einzige Nachweis, dass ein Write unterwegs war.
 */
async function aufraeumen(supabase: ReturnType<typeof createAdminClient>) {
	if (Math.random() >= 0.01) return;
	const vor30Tagen = new Date(Date.now() - 30 * 86400000).toISOString();
	try {
		await supabase
			.from("tb_anfrage_journal")
			.delete()
			.eq("abgeschlossen", true)
			.lt("erstellt_am", vor30Tagen);
	} catch {
		// Best effort: Beim nächsten Write wird es erneut versucht.
	}
}
