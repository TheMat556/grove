import { toIsoDate } from "@/lib/saison";
import { istImZeitraum, type Zeitraum } from "@/lib/umsatz";

/** Minimaler Positionsausschnitt für die Stückzahl-Auswertung. */
export type ProduktAnzahlPosition = {
	produkt_id: string;
	menge: number;
	produkt: { art: string; bezeichnung: string } | null;
};

/** Minimaler Verkaufsausschnitt (VerkaufMitDetails erfüllt das strukturell). */
export type ProduktAnzahlVerkauf = {
	verkauft_am: string;
	positionen: ProduktAnzahlPosition[];
};

export type ProduktAnzahl = {
	produktId: string;
	produkt: string;
	anzahl: number;
};

/** Verkaufte Stückzahl je Produkt im Zeitraum, absteigend sortiert. */
export function anzahlProProdukt(
	verkaeufe: ProduktAnzahlVerkauf[],
	zeitraum: Zeitraum,
	now = new Date(),
): ProduktAnzahl[] {
	const heute = toIsoDate(now);
	const proProdukt = new Map<string, ProduktAnzahl>();

	for (const verkauf of verkaeufe) {
		const tag = toIsoDate(new Date(verkauf.verkauft_am));
		if (!istImZeitraum(tag, zeitraum, heute)) continue;

		for (const position of verkauf.positionen) {
			const zeile = proProdukt.get(position.produkt_id) ?? {
				produktId: position.produkt_id,
				produkt: position.produkt
					? `${position.produkt.art} ${position.produkt.bezeichnung}`
					: "Unbekanntes Produkt",
				anzahl: 0,
			};
			zeile.anzahl += position.menge;
			proProdukt.set(position.produkt_id, zeile);
		}
	}

	return [...proProdukt.values()].sort(
		(a, b) => b.anzahl - a.anzahl || a.produkt.localeCompare(b.produkt),
	);
}
