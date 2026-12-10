import { describe, expect, it } from "vitest";
import {
	type PreisProMeterPosition,
	preisProMeterProTag,
} from "./preis-pro-meter";

/** Baum-Position: Höhe in Metern, Menge, Einzelpreis in Euro. */
function baum(
	meter: number,
	menge: number,
	einzelpreis: number,
): PreisProMeterPosition {
	return {
		menge,
		einzelpreis,
		hoehe_cm: meter * 100,
		produkt: { art: "Baum" },
	};
}

describe("preisProMeterProTag", () => {
	it("mittelt den Meterpreis pro Tag gewichtet über die Höhe", () => {
		const tage = preisProMeterProTag([
			{
				verkauft_am: "2026-12-05T12:00:00Z",
				positionen: [
					baum(2, 1, 50), // 25 €/m
					baum(3, 1, 45), // 15 €/m
				],
			},
		]);

		expect(tage).toEqual([
			{
				datum: "2026-12-05",
				baeume: 2,
				meter: 5,
				umsatz: 95,
				preisProMeter: 19,
				preisProBaum: 47.5,
			},
		]);
	});

	it("mittelt den Verkaufspreis je Baum: 10 €, 20 €, 30 € ergeben 20 €", () => {
		const tage = preisProMeterProTag([
			{
				verkauft_am: "2026-12-05T12:00:00Z",
				positionen: [baum(2, 1, 10), baum(2, 1, 20), baum(3, 1, 30)],
			},
		]);

		expect(tage[0].preisProBaum).toBe(20);
	});

	it("gewichtet den Baumpreis mit der Menge einer Position", () => {
		const tage = preisProMeterProTag([
			{
				verkauft_am: "2026-12-05T12:00:00Z",
				positionen: [baum(2, 2, 10), baum(2, 1, 20)],
			},
		]);

		// (2 × 10 € + 1 × 20 €) ÷ 3 Bäume = 13,33 €
		expect(tage[0].preisProBaum).toBeCloseTo(40 / 3);
	});

	it("zählt Bäume ohne Höhe für den Baumpreis, nicht für den Meterpreis", () => {
		const tage = preisProMeterProTag([
			{
				verkauft_am: "2026-12-05T12:00:00Z",
				positionen: [baum(2, 1, 50), baum(0, 1, 40)],
			},
		]);

		expect(tage).toHaveLength(1);
		expect(tage[0].baeume).toBe(2);
		expect(tage[0].meter).toBe(2);
		expect(tage[0].umsatz).toBe(90);
		// Meterpreis nur aus dem Baum mit Höhe: 50 € ÷ 2 m.
		expect(tage[0].preisProMeter).toBe(25);
		// Baumpreis aus beiden Bäumen: (50 € + 40 €) ÷ 2.
		expect(tage[0].preisProBaum).toBe(45);
	});

	it("liefert auch für Tage mit ausschließlich höhenlosen Bäumen einen Baumpreis", () => {
		const tage = preisProMeterProTag([
			{
				verkauft_am: "2026-12-05T12:00:00Z",
				positionen: [baum(0, 3, 30)],
			},
		]);

		expect(tage).toEqual([
			{
				datum: "2026-12-05",
				baeume: 3,
				meter: 0,
				umsatz: 90,
				preisProMeter: 0,
				preisProBaum: 30,
			},
		]);
	});

	it("summiert mehrere Verkäufe desselben Tages", () => {
		const tage = preisProMeterProTag([
			{ verkauft_am: "2026-12-05T09:00:00Z", positionen: [baum(2, 1, 50)] },
			{ verkauft_am: "2026-12-05T17:00:00Z", positionen: [baum(2, 2, 40)] },
		]);

		expect(tage).toHaveLength(1);
		expect(tage[0].baeume).toBe(3);
		expect(tage[0].meter).toBe(6);
		expect(tage[0].preisProMeter).toBeCloseTo(130 / 6);
	});

	it("ignoriert Kreuze und Tage ohne Baumverkäufe", () => {
		const tage = preisProMeterProTag([
			{
				verkauft_am: "2026-12-05T12:00:00Z",
				positionen: [{ ...baum(2, 1, 50), produkt: { art: "Kreuz" } }],
			},
		]);

		expect(tage).toEqual([]);
	});

	it("sortiert Tage neueste zuerst", () => {
		const tage = preisProMeterProTag([
			{ verkauft_am: "2026-12-01T12:00:00Z", positionen: [baum(2, 1, 40)] },
			{ verkauft_am: "2026-12-03T12:00:00Z", positionen: [baum(2, 1, 44)] },
		]);

		expect(tage.map((tag) => tag.datum)).toEqual(["2026-12-03", "2026-12-01"]);
	});

	it("liefert für leere Eingabe keine Zeilen", () => {
		expect(preisProMeterProTag([])).toEqual([]);
	});
});
