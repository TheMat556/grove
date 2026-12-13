import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Idempotenz für Formular-Submits: Der Client schickt pro Submit einen
 * zufälligen Schlüssel ($schluessel) mit und journalisiert ihn lokal. Wird die
 * PWA während des Speicherns geschlossen, wiederholt der Client den Request
 * beim nächsten Öffnen – beansprucheOderSkip() erkennt am Schlüssel, ob der
 * Server ihn bereits ausgeführt hat, und verhindert so Doppelspeicherungen.
 *
 * Zugriff läuft über den Service-Role-Client: RLS ohne Policies hält die
 * Tabelle für anon/authenticated über die API geschlossen.
 */

/** Liest den $schluessel aus einem FormData (oder null ohne Schlüssel). */
function anfrageSchluessel(formData: FormData): string | null {
	const wert = formData.get("$schluessel");
	return typeof wert === "string" && wert ? wert : null;
}

/**
 * Replay-Schutz um einen Write: Beansprucht den $schluessel aus dem FormData.
 * true = erste Beanspruchung, der Aufrufer darf ausführen; false = der Server
 * hat diesen Request bereits ausgeführt, das Replay wird übersprungen und
 * als Erfolg gemeldet. Ohne Schlüssel (direkte Aufrufe, Tests) immer true.
 */
export async function beansprucheOderSkip(
	formData: FormData,
): Promise<boolean> {
	const schluessel = anfrageSchluessel(formData);
	if (schluessel === null) return true;

	const supabase = createAdminClient();
	const { error } = await supabase
		.from("tb_anfrage_journal")
		.insert({ schluessel });

	// Unique-Verstoß = Schlüssel war schon da: bereits ausgeführt.
	if (error) {
		if (error.code === "23505") return false;
		throw new Error(
			`Anfrage konnte nicht beansprucht werden: ${error.message}`,
		);
	}

	// Gelegentlich (ca. 1 von 100 Writes) alte Schlüssel aufräumen, damit das
	// Journal nicht unbegrenzt wächst. Fehlschlagen darf ruhig – beim nächsten
	// Mal gibt es einen neuen Versuch.
	if (Math.random() < 0.01) {
		const vor30Tagen = new Date(Date.now() - 30 * 86400000).toISOString();
		await supabase
			.from("tb_anfrage_journal")
			.delete()
			.lt("erstellt_am", vor30Tagen)
			.then(
				() => undefined,
				() => undefined,
			);
	}
	return true;
}

/**
 * Macht die Beanspruchung nach einem fehlgeschlagenen Write rückgängig, damit
 * ein Retry nicht am eigenen, bereits verbrauchten Schlüssel scheitert.
 * Best effort: Schlägt das Freigeben selbst fehl, bleibt der Schlüssel
 * stehen und der Retry kehrt als Erfolg zurück, ohne zu schreiben – selten
 * und unkritisch (der fehlgeschlagene Write wurde ja schon gemeldet).
 */
export async function freigebenAnfrage(formData: FormData): Promise<void> {
	const schluessel = anfrageSchluessel(formData);
	if (schluessel === null) return;
	const supabase = createAdminClient();
	await supabase
		.from("tb_anfrage_journal")
		.delete()
		.eq("schluessel", schluessel)
		.then(
			() => undefined,
			() => undefined,
		);
}
