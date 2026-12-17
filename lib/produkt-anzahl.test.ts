import { describe, expect, it } from "vitest";
import {
	anzahlProProdukt,
	type ProduktAnzahlPosition,
	type ProduktAnzahlVerkauf,
} from "@/lib/produkt-anzahl";

const jetzt = new Date("2026-11-27T12:00:00Z");

function position(
	id: string,
	bezeichnung: string,
	menge: number,
	art = "Baum",
): ProduktAnzahlPosition {
	return { produkt_id: id, menge, produkt: { art, bezeichnung } };
}

const verkaeufe: ProduktAnzahlVerkauf[] = [
	{
		verkauft_am: "2026-11-27T10:00:00Z",
		positionen: [
			position("a", "Edeltanne", 2),
			position("b", "Kreuz Standard", 1, "Kreuz"),
		],
	},
	{
		verkauft_am: "2026-11-26T10:00:00Z",
		positionen: [position("a", "Edeltanne", 3)],
	},
	{
		verkauft_am: "2026-11-20T10:00:00Z",
		positionen: [position("a", "Edeltanne", 10)],
	},
];

describe("anzahlProProdukt", () => {
	it("zählt heute nur heutige Verkäufe und sortiert absteigend", () => {
		expect(anzahlProProdukt(verkaeufe, "heute", jetzt)).toEqual([
			{ produktId: "a", produkt: "Baum Edeltanne", anzahl: 2 },
			{ produktId: "b", produkt: "Kreuz Kreuz Standard", anzahl: 1 },
		]);
	});

	it("summiert die letzten drei Tage inklusive heute", () => {
		expect(anzahlProProdukt(verkaeufe, "dreiTage", jetzt)).toEqual([
			{ produktId: "a", produkt: "Baum Edeltanne", anzahl: 5 },
			{ produktId: "b", produkt: "Kreuz Kreuz Standard", anzahl: 1 },
		]);
	});

	it("summiert die gesamte Saison", () => {
		expect(anzahlProProdukt(verkaeufe, "gesamt", jetzt)[0]).toEqual({
			produktId: "a",
			produkt: "Baum Edeltanne",
			anzahl: 15,
		});
	});

	it("addiert mehrere Positionen desselben Produkts", () => {
		const doppelt: ProduktAnzahlVerkauf[] = [
			{
				verkauft_am: "2026-11-27T10:00:00Z",
				positionen: [
					position("a", "Edeltanne", 2),
					position("a", "Edeltanne", 4),
				],
			},
		];
		expect(anzahlProProdukt(doppelt, "heute", jetzt)).toEqual([
			{ produktId: "a", produkt: "Baum Edeltanne", anzahl: 6 },
		]);
	});

	it("ordnet Verkäufe nach dem Berlin-Kalender zu", () => {
		// 2026-11-26T23:30Z ist in Berlin (CET) schon der 27.11. um 00:30.
		const nachMitternacht: ProduktAnzahlVerkauf[] = [
			{
				verkauft_am: "2026-11-26T23:30:00Z",
				positionen: [position("a", "Edeltanne", 1)],
			},
		];
		expect(anzahlProProdukt(nachMitternacht, "heute", jetzt)).toHaveLength(1);
	});
});
