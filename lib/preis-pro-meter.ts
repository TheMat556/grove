import { toIsoDate } from "@/lib/saison";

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
	/**
	 * Durchschnittlicher Verkaufspreis je Baum am Tag (Tagesumsatz ÷ verkaufte
	 * Bäume). Beispiel: an einem Tag wurden für 10 €, 20 € und 30 € Bäume
	 * verkauft – der Ø-Preis je Baum ist 20 €.
	 */
	preisProBaum: number;
};

/**
 * Tagesauswertung der Baumverkäufe: Umsatz, Meter und Ø-Preise je Tag. Nur
 * Baum-Positionen zählen (Kreuze haben keinen Meterpreis), Tage ohne verkaufte
 * Bäume entfallen. Sortierung: neueste zuerst. Grundlage für die Karten
 * „Ø Preis pro Meter" und „Ø Preis pro Baum"; deren Zeitraum-Auswahl filtert
 * das fertige Tages-Ergebnis.
 */
export function preisProMeterProTag(
	verkaeufe: PreisProMeterVerkauf[],
): PreisProMeterTag[] {
	const tage = new Map<
		string,
		{ baeume: number; meter: number; umsatz: number }
	>();

	for (const verkauf of verkaeufe) {
		const datum = toIsoDate(new Date(verkauf.verkauft_am));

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
			preisProBaum: eintrag.umsatz / eintrag.baeume,
		}));
}
