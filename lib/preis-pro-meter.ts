import { toIsoDate } from "@/lib/saison";
import { type UmsatzZeitraum, zeitraumGrenze } from "@/lib/umsatz";

/** Minimaler Positionsausschnitt für die Meterpreis-Auswertung. */
export type PreisProMeterPosition = {
	menge: number;
	einzelpreis: number;
	hoehe_cm: number;
	produkt: { art: string } | null;
};

/** Minimaler Verkaufsausschnitt (VerkaufMitDetails erfüllt das strukturell). */
export type PreisProMeterVerkauf = {
	verkauft_am: string;
	positionen: PreisProMeterPosition[];
};

export type PreisProMeterTag = {
	datum: string;
	baeume: number;
	meter: number;
	umsatz: number;
	/** Gewichteter Durchschnitt: Tagesumsatz ÷ Tagesmeter. */
	preisProMeter: number;
};

/**
 * Durchschnittlicher Verkaufspreis je Meter Baumhöhe pro Verkaufstag, optional
 * auf einen Zeitraum begrenzt (gleiche Fenster wie die Umsatz-Auswertung).
 * Nur Baum-Positionen zählen (Kreuze haben keinen Meterpreis), Tage ohne
 * verkaufte Bäume entfallen. Sortierung: neueste zuerst.
 */
export function preisProMeterProTag(
	verkaeufe: PreisProMeterVerkauf[],
	zeitraum: UmsatzZeitraum = "gesamt",
	now = new Date(),
): PreisProMeterTag[] {
	const grenze = zeitraumGrenze(zeitraum, toIsoDate(now));
	const tage = new Map<
		string,
		{ baeume: number; meter: number; umsatz: number }
	>();

	for (const verkauf of verkaeufe) {
		const datum = toIsoDate(new Date(verkauf.verkauft_am));
		if (grenze && datum < grenze) continue;

		for (const position of verkauf.positionen) {
			if (position.produkt?.art !== "Baum") continue;

			const meter = (position.hoehe_cm / 100) * position.menge;
			if (meter <= 0) continue;

			const eintrag = tage.get(datum) ?? { baeume: 0, meter: 0, umsatz: 0 };
			eintrag.baeume += position.menge;
			eintrag.meter += meter;
			eintrag.umsatz += position.einzelpreis * position.menge;
			tage.set(datum, eintrag);
		}
	}

	return [...tage.entries()]
		.sort(([a], [b]) => b.localeCompare(a))
		.map(([datum, eintrag]) => ({
			datum,
			baeume: eintrag.baeume,
			meter: eintrag.meter,
			umsatz: eintrag.umsatz,
			preisProMeter: eintrag.umsatz / eintrag.meter,
		}));
}
