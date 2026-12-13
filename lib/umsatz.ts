import { toIsoDate } from "@/lib/saison";

/** Zeitraum-Auswahl für die Umsatz-, Statistik- und Meterpreis-Karten. */
export const UMSATZ_ZEITRAEUME = [
	{ value: "heute", label: "Heute" },
	{ value: "dreiTage", label: "Letzte 3 Tage" },
	{ value: "woche", label: "Letzte Woche" },
	{ value: "gesamt", label: "Gesamte Saison" },
] as const;

export type UmsatzZeitraum = (typeof UMSATZ_ZEITRAEUME)[number]["value"];

/**
 * Zeitraum-Auswahl der Karten: eine der festen Vorlagen oder ein frei
 * gewählter Bereich mit inklusiven ISO-Grenzen.
 */
export type Zeitraum = UmsatzZeitraum | { von: string; bis: string };

export type UmsatzVerkauf = {
	stand_id: string;
	stand: string;
	verkauft_am: string;
	preis_gesamt: number;
};

/** Minimaler Verkaufsausschnitt für die Statistik-Karte. */
export type StatistikVerkauf = {
	verkauft_am: string;
	preis_gesamt: number;
	/** Verkaufte Bäume dieses Verkaufs (Kreuze zählen nicht). */
	baeume: number;
};

/** Ein Kalendertag der Statistik-Karte. */
export type StatistikTag = {
	datum: string;
	baeume: number;
	umsatz: number;
};

export type UmsatzProStandZeile = {
	standId: string;
	stand: string;
	umsatz: number;
	anzahl: number;
};

/** Erster Tag des Zeitraums als Offset in Tagen vor heute; fehlt = ganze Saison. */
const ZEITRAUM_TAGE: Partial<Record<UmsatzZeitraum, number>> = {
	heute: 0,
	dreiTage: 2,
	woche: 6,
};

/** ISO-Datum vor `tage` Tagen (heute = 0), im Betriebs-Kalender. */
function grenzTag(heute: string, tage: number) {
	const tag = new Date(`${heute}T00:00:00Z`);
	tag.setUTCDate(tag.getUTCDate() - tage);
	return tag.toISOString().slice(0, 10);
}

/**
 * Grenzen des Zeitraums als ISO-Daten; eine fehlende Grenze ist offen (die
 * ganze Saison). Freie Zeiträume bringen beide Grenzen mit.
 */
export function zeitraumGrenzen(
	zeitraum: Zeitraum,
	heute = toIsoDate(new Date()),
): { von?: string; bis?: string } {
	if (typeof zeitraum === "object") {
		return { von: zeitraum.von, bis: zeitraum.bis };
	}

	const tage = ZEITRAUM_TAGE[zeitraum];
	return tage === undefined ? {} : { von: grenzTag(heute, tage) };
}

/** Liegt der Tag im Zeitraum? Grenzen sind inklusive. */
export function istImZeitraum(
	tag: string,
	zeitraum: Zeitraum,
	heute = toIsoDate(new Date()),
): boolean {
	const { von, bis } = zeitraumGrenzen(zeitraum, heute);
	return (!von || tag >= von) && (!bis || tag <= bis);
}

/**
 * Umsatz je Stand im gewählten Zeitraum, absteigend sortiert. Zeiträume sind
 * inklusive heute: "Letzte 3 Tage" = heute + 2 Tage davor, "Letzte Woche" = 7
 * Kalendertage inklusive heute.
 */
export function umsatzProStand(
	verkaeufe: UmsatzVerkauf[],
	zeitraum: Zeitraum,
	now = new Date(),
): UmsatzProStandZeile[] {
	const heute = toIsoDate(now);

	const proStand = new Map<string, UmsatzProStandZeile>();
	for (const verkauf of verkaeufe) {
		const tag = toIsoDate(new Date(verkauf.verkauft_am));
		if (!istImZeitraum(tag, zeitraum, heute)) continue;

		const zeile = proStand.get(verkauf.stand_id) ?? {
			standId: verkauf.stand_id,
			stand: verkauf.stand,
			umsatz: 0,
			anzahl: 0,
		};
		zeile.umsatz += verkauf.preis_gesamt;
		zeile.anzahl += 1;
		proStand.set(verkauf.stand_id, zeile);
	}

	return [...proStand.values()].sort((a, b) => b.umsatz - a.umsatz);
}

/** Alle ISO-Tage von `von` bis `bis` inklusive. */
function tageZwischen(von: string, bis: string): string[] {
	const tage: string[] = [];
	const tag = new Date(`${von}T00:00:00Z`);
	const ende = new Date(`${bis}T00:00:00Z`);

	while (tag <= ende) {
		tage.push(tag.toISOString().slice(0, 10));
		tag.setUTCDate(tag.getUTCDate() + 1);
	}
	return tage;
}

/** Höchstens so viele Kalendertage füllt die Statistik lückenlos auf. */
const MAX_STATISTIK_TAGE = 366;

const TAG_MS = 86_400_000;

/**
 * Tageswerte der Statistik-Karte: verkaufte Bäume und Umsatz je Kalendertag,
 * chronologisch und inklusive Tagen ohne Verkauf (Nullwerte). Ohne feste
 * Startgrenze (gesamte Saison) beginnt die Reihe am ersten Verkaufstag und
 * reicht bis heute. Zu große Zeiträume werden vor dem Materialisieren der Tage
 * auf die letzten MAX_STATISTIK_TAGE begrenzt; die Reihe bleibt lückenlos.
 */
export function taeglicheStatistik(
	verkaeufe: StatistikVerkauf[],
	zeitraum: Zeitraum,
	now = new Date(),
): StatistikTag[] {
	const heute = toIsoDate(now);
	const { von, bis } = zeitraumGrenzen(zeitraum, heute);

	const proTag = new Map<string, StatistikTag>();
	for (const verkauf of verkaeufe) {
		const datum = toIsoDate(new Date(verkauf.verkauft_am));
		if (!istImZeitraum(datum, zeitraum, heute)) continue;

		const tag = proTag.get(datum) ?? { datum, baeume: 0, umsatz: 0 };
		tag.baeume += verkauf.baeume;
		tag.umsatz += verkauf.preis_gesamt;
		proTag.set(datum, tag);
	}

	const verkaufstage = [...proTag.values()].sort((a, b) =>
		a.datum.localeCompare(b.datum),
	);
	const start = von ?? verkaufstage[0]?.datum ?? heute;
	const ende = bis ?? heute;
	const fruehesterStart = new Date(
		new Date(`${ende}T00:00:00Z`).getTime() - (MAX_STATISTIK_TAGE - 1) * TAG_MS,
	)
		.toISOString()
		.slice(0, 10);

	return tageZwischen(
		start < fruehesterStart ? fruehesterStart : start,
		ende,
	).map((datum) => proTag.get(datum) ?? { datum, baeume: 0, umsatz: 0 });
}
