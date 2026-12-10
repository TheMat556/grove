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
	/** Gewichteter Durchschnitt: Umsatz der Bäume mit Höhe ÷ Tagesmeter. */
	preisProMeter: number;
	/**
	 * Durchschnittlicher Verkaufspreis je Baum am Tag (Tagesumsatz ÷ verkaufte
	 * Bäume). Bäume ohne Höhenangabe zählen mit. Beispiel: an einem Tag wurden
	 * für 10 €, 20 € und 30 € Bäume verkauft – der Ø-Preis je Baum ist 20 €.
	 */
	preisProBaum: number;
};

/**
 * Tagesauswertung der Baumverkäufe: Umsatz, Meter und Ø-Preise je Tag. Nur
 * Baum-Positionen zählen (Kreuze haben keinen Meterpreis), Tage ohne verkaufte
 * Bäume entfallen. Bäume ohne Höhenangabe fließen in den Ø-Preis je Baum, aber
 * nicht in Meter und Meterpreis ein. Sortierung: neueste zuerst. Grundlage für
 * die Karten „Ø Preis pro Meter" und „Ø Preis pro Baum"; deren Zeitraum-Auswahl
 * filtert das fertige Tages-Ergebnis.
 */
export function preisProMeterProTag(
	verkaeufe: PreisProMeterVerkauf[],
): PreisProMeterTag[] {
	const tage = new Map<
		string,
		{ baeume: number; meter: number; umsatz: number; meterUmsatz: number }
	>();

	for (const verkauf of verkaeufe) {
		const datum = toIsoDate(new Date(verkauf.verkauft_am));

		for (const position of verkauf.positionen) {
			if (position.produkt?.art !== "Baum") continue;

			const umsatz = position.einzelpreis * position.menge;
			const eintrag = tage.get(datum) ?? {
				baeume: 0,
				meter: 0,
				umsatz: 0,
				meterUmsatz: 0,
			};
			eintrag.baeume += position.menge;
			eintrag.umsatz += umsatz;
			const meter = (position.hoehe_cm / 100) * position.menge;
			if (meter > 0) {
				eintrag.meter += meter;
				eintrag.meterUmsatz += umsatz;
			}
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
			// Ohne Höhe gibt es keinen Meterpreis; die Saison-Summe bleibt trotzdem
			// korrekt, weil die Karte preisProMeter · meter summiert.
			preisProMeter:
				eintrag.meter > 0 ? eintrag.meterUmsatz / eintrag.meter : 0,
			preisProBaum: eintrag.baeume > 0 ? eintrag.umsatz / eintrag.baeume : 0,
		}));
}
