/**
 * Lokales Journal offener Speicher-Requests (localStorage). Vor jedem
 * asynchronen Speichern wird der Request hier eingetragen und nach der
 * Bestätigung des Servers wieder entfernt. Wurde die PWA während des
 * Speicherns geschlossen, bevor die Antwort ankam, wiederholt der
 * Speicher-Manager die Einträge beim nächsten Öffnen – der Server erkennt
 * am $schluessel bereits ausgeführte Writes und überspringt sie
 * (Idempotenz, siehe lib/data/anfrage-journal.ts).
 *
 * Jeder Eintrag liegt unter einem eigenen Schlüssel: Zwei Tabs, die
 * gleichzeitig speichern, überschreiben sich so nicht gegenseitig (ein
 * gemeinsames JSON-Array würde beim Lesen-Ändern-Schreiben Einträge
 * verlieren).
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
	/** Konto, das den Request gestellt hat: fremde Einträge werden nicht wiederholt. */
	benutzer?: string;
};

const PRAEFIX = "grove:anfrage-journal:";
/** Altes Format (ein JSON-Array); wird beim Lesen einmalig umgeschrieben. */
const ALT = "grove:anfrage-journal";

/**
 * Konto des angemeldeten Benutzers, gesetzt vom Speicher-Manager im
 * geschützten Layout. Neue Einträge werden damit gestempelt, damit ein
 * späterer Replay nicht unter fremder Anmeldung schreibt.
 */
let aktuellerBenutzer: string | null = null;

export function journalBenutzerSetzen(benutzerId: string | null): void {
	aktuellerBenutzer = benutzerId;
}

/**
 * Erzeugt den Idempotenz-Schlüssel für einen Submit, setzt ihn als
 * $schluessel ins FormData und journalisiert den Request vor dem
 * Absenden. `dauerhaft: false` heißt: Der Speicher ist voll oder gesperrt –
 * der Aufrufer darf dann nicht so tun, als sei der Request replaybar.
 */
export function journalieren(
	formData: FormData,
	meta: { entity: string; art: AnfrageArt; label: string },
): { schluessel: string; dauerhaft: boolean } {
	const schluessel = crypto.randomUUID();
	formData.set("$schluessel", schluessel);
	const felder = Object.fromEntries(formData) as Record<string, string>;
	const dauerhaft = eintragSchreiben({
		schluessel,
		...meta,
		felder,
		benutzer: aktuellerBenutzer ?? undefined,
	});
	return { schluessel, dauerhaft };
}

export function journalLesen(): JournalEintrag[] {
	const eintraege: JournalEintrag[] = [];
	try {
		altesFormatUebernehmen();
		for (let i = 0; i < localStorage.length; i++) {
			const name = localStorage.key(i);
			if (!name?.startsWith(PRAEFIX)) continue;
			const roh = localStorage.getItem(name);
			if (roh) eintraege.push(JSON.parse(roh) as JournalEintrag);
		}
	} catch {
		// Gesperrter Speicher oder kaputter Eintrag: was lesbar ist, zählt.
	}
	return eintraege;
}

/** true = dauerhaft gespeichert (Replay nach App-Neustart möglich). */
export function eintragHinzufuegen(eintrag: JournalEintrag): boolean {
	return eintragSchreiben(eintrag);
}

export function eintragEntfernen(schluessel: string): void {
	try {
		localStorage.removeItem(PRAEFIX + schluessel);
	} catch {
		// Gesperrter Speicher: nichts zu entfernen.
	}
}

function eintragSchreiben(eintrag: JournalEintrag): boolean {
	try {
		localStorage.setItem(PRAEFIX + eintrag.schluessel, JSON.stringify(eintrag));
		return true;
	} catch {
		// Voller/gesperrter Speicher: ohne Journal weiterarbeiten – dann fehlt
		// nur der Replay-Schutz nach einem App-Neustart.
		return false;
	}
}

/** Einmalig: Einträge des alten Array-Formats auf Einzel-Schlüssel heben. */
function altesFormatUebernehmen(): void {
	const roh = localStorage.getItem(ALT);
	if (roh === null) return;

	let alt: JournalEintrag[];
	try {
		alt = JSON.parse(roh) as JournalEintrag[];
	} catch {
		localStorage.removeItem(ALT);
		return;
	}

	// Erst löschen, wenn jeder Eintrag dauerhaft liegt – sonst ginge beim
	// Umschreiben ein offener Request verloren.
	if (alt.every((eintrag) => eintragSchreiben(eintrag))) {
		localStorage.removeItem(ALT);
	}
}
