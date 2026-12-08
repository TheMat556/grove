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

describe("preisProMeterProTag Zeitraum", () => {
	const jetzt = new Date("2026-12-05T12:00:00Z");

	it("beginnt bei 'Letzte Woche' sechs Tage vor heute", () => {
		const tage = preisProMeterProTag(
			[
				{ verkauft_am: "2026-12-04T10:00:00Z", positionen: [baum(2, 1, 50)] },
				{ verkauft_am: "2026-11-20T10:00:00Z", positionen: [baum(2, 1, 40)] },
			],
			"woche",
			jetzt,
		);
		expect(tage.map((tag) => tag.datum)).toEqual(["2026-12-04"]);
	});

	it("zählt bei 'Heute' nur heutige Baumverkäufe", () => {
		const tage = preisProMeterProTag(
			[
				{ verkauft_am: "2026-12-05T10:00:00Z", positionen: [baum(2, 1, 50)] },
				{ verkauft_am: "2026-12-03T10:00:00Z", positionen: [baum(2, 1, 40)] },
			],
			"heute",
			jetzt,
		);
		expect(tage.map((tag) => tag.datum)).toEqual(["2026-12-05"]);
	});

	it("liefert bei leerem Zeitraum keine Zeilen", () => {
		expect(
			preisProMeterProTag(
				[{ verkauft_am: "2026-11-20T10:00:00Z", positionen: [baum(2, 1, 40)] }],
				"heute",
				jetzt,
			),
		).toEqual([]);
	});
});
