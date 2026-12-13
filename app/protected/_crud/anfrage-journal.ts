/**
 * Lokales Journal offener Speicher-Requests (localStorage). Vor jedem
 * asynchronen Speichern wird der Request hier eingetragen und nach der
 * Bestätigung des Servers wieder entfernt. Wurde die PWA während des
 * Speicherns geschlossen, bevor die Antwort ankam, wiederholt der
 * Speicher-Manager die Einträge beim nächsten Öffnen – der Server erkennt
 * am $schluessel bereits ausgeführte Writes und überspringt sie
 * (Idempotenz, siehe lib/data/anfrage-journal.ts).
 *
 * Reines Browser-Modul: nur aus Client-Komponenten verwenden.
 */
export type AnfrageArt = "create" | "update";

export type JournalEintrag = {
	/** Idempotenz-Schlüssel; identisch mit $schluessel im FormData. */
	schluessel: string;
	/** Registry-Schlüssel der Server-Action (siehe wiederholen.ts). */
	entity: string;
	art: AnfrageArt;
	/** Anzeigename für Meldungen, z. B. "Kunde". */
	label: string;
	/** Formularfelder inkl. $schluessel für die Wiederholung. */
	felder: Record<string, string>;
};

const SPEICHERORT = "grove:anfrage-journal";

/**
 * Erzeugt den Idempotenz-Schlüssel für einen Submit, setzt ihn als
 * $schluessel ins FormData und journalisiert den Request vor dem
 * Absenden. Liefert den Schlüssel zurück, z. B. für die Entfernung nach
 * Abschluss (siehe Speicher-Manager und verkauf-form).
 */
export function journalieren(
	formData: FormData,
	meta: { entity: string; art: AnfrageArt; label: string },
): string {
	const schluessel = crypto.randomUUID();
	formData.set("$schluessel", schluessel);
	const felder = Object.fromEntries(formData) as Record<string, string>;
	eintragHinzufuegen({ schluessel, ...meta, felder });
	return schluessel;
}

export function journalLesen(): JournalEintrag[] {
	try {
		const roh = localStorage.getItem(SPEICHERORT);
		return roh ? (JSON.parse(roh) as JournalEintrag[]) : [];
	} catch {
		return [];
	}
}

export function eintragHinzufuegen(eintrag: JournalEintrag): void {
	const eintraege = journalLesen();
	eintraege.push(eintrag);
	schreiben(eintraege);
}

export function eintragEntfernen(schluessel: string): void {
	schreiben(
		journalLesen().filter((eintrag) => eintrag.schluessel !== schluessel),
	);
}

function schreiben(eintraege: JournalEintrag[]): void {
	try {
		localStorage.setItem(SPEICHERORT, JSON.stringify(eintraege));
	} catch {
		// Voller/gesperrter Speicher: ohne Journal weiterarbeiten – dann fehlt
		// nur der Replay-Schutz nach einem App-Neustart.
	}
}
