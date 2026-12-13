import { describe, expect, it } from "vitest";
import {
	taeglicheStatistik,
	type UmsatzVerkauf,
	umsatzProStand,
} from "@/lib/umsatz";

const jetzt = new Date("2026-11-27T12:00:00Z");

const verkauf = (
	standId: string,
	stand: string,
	verkauftAm: string,
	preis: number,
): UmsatzVerkauf => ({
	stand_id: standId,
	stand,
	verkauft_am: verkauftAm,
	preis_gesamt: preis,
});

const verkaeufe = [
	verkauf("a", "Stand A", "2026-11-27T10:00:00Z", 100),
	verkauf("a", "Stand A", "2026-11-26T10:00:00Z", 50),
	verkauf("b", "Stand B", "2026-11-25T10:00:00Z", 30),
	verkauf("b", "Stand B", "2026-11-20T10:00:00Z", 999),
];

describe("umsatzProStand", () => {
	it("zählt heute nur heutige Verkäufe und sortiert absteigend", () => {
		expect(umsatzProStand(verkaeufe, "heute", jetzt)).toEqual([
			{ standId: "a", stand: "Stand A", umsatz: 100, anzahl: 1 },
		]);
	});

	it("umfasst bei den letzten 3 Tagen heute + 2 Tage davor", () => {
		expect(umsatzProStand(verkaeufe, "dreiTage", jetzt)).toEqual([
			{ standId: "a", stand: "Stand A", umsatz: 150, anzahl: 2 },
			{ standId: "b", stand: "Stand B", umsatz: 30, anzahl: 1 },
		]);
	});

	it("umfasst bei der letzten Woche 7 Kalendertage inklusive heute", () => {
		expect(umsatzProStand(verkaeufe, "woche", jetzt)).toEqual([
			{ standId: "a", stand: "Stand A", umsatz: 150, anzahl: 2 },
			{ standId: "b", stand: "Stand B", umsatz: 30, anzahl: 1 },
		]);
	});

	it("summiert bei der gesamten Saison alle Verkäufe", () => {
		expect(umsatzProStand(verkaeufe, "gesamt", jetzt)).toEqual([
			{ standId: "b", stand: "Stand B", umsatz: 1029, anzahl: 2 },
			{ standId: "a", stand: "Stand A", umsatz: 150, anzahl: 2 },
		]);
	});

	it("ordnet Verkäufe nach dem Berlin-Kalender zu", () => {
		// 2026-11-26T23:30Z ist in Berlin (CET) schon der 27.11. um 00:30.
		const nachMitternacht = [
			verkauf("a", "Stand A", "2026-11-26T23:30:00Z", 10),
		];

		expect(umsatzProStand(nachMitternacht, "heute", jetzt)).toHaveLength(1);
	});
});

describe("freier Zeitraum", () => {
	it("filtert inklusive beider Grenzen", () => {
		expect(
			umsatzProStand(
				verkaeufe,
				{ von: "2026-11-25", bis: "2026-11-26" },
				jetzt,
			),
		).toEqual([
			{ standId: "a", stand: "Stand A", umsatz: 50, anzahl: 1 },
			{ standId: "b", stand: "Stand B", umsatz: 30, anzahl: 1 },
		]);
	});
});

describe("taeglicheStatistik", () => {
	const statistik = [
		{ verkauft_am: "2026-11-27T10:00:00Z", preis_gesamt: 100, baeume: 2 },
		{ verkauft_am: "2026-11-20T10:00:00Z", preis_gesamt: 999, baeume: 5 },
	];

	it("füllt jeden Tag des Zeitraums auf, auch ohne Verkauf", () => {
		expect(
			taeglicheStatistik(
				statistik,
				{ von: "2026-11-25", bis: "2026-11-27" },
				jetzt,
			),
		).toEqual([
			{ datum: "2026-11-25", baeume: 0, umsatz: 0 },
			{ datum: "2026-11-26", baeume: 0, umsatz: 0 },
			{ datum: "2026-11-27", baeume: 2, umsatz: 100 },
		]);
	});

	it("umfasst bei der letzten Woche sieben Kalendertage bis heute", () => {
		const tage = taeglicheStatistik(statistik, "woche", jetzt);

		expect(tage.map((tag) => tag.datum)).toEqual([
			"2026-11-21",
			"2026-11-22",
			"2026-11-23",
			"2026-11-24",
			"2026-11-25",
			"2026-11-26",
			"2026-11-27",
		]);
		expect(tage.at(-1)).toEqual({
			datum: "2026-11-27",
			baeume: 2,
			umsatz: 100,
		});
	});

	it("beginnt bei der gesamten Saison am ersten Verkaufstag", () => {
		const tage = taeglicheStatistik(statistik, "gesamt", jetzt);

		expect(tage).toHaveLength(8);
		expect(tage[0]).toEqual({
			datum: "2026-11-20",
			baeume: 5,
			umsatz: 999,
		});
		expect(tage.at(-1)?.datum).toBe("2026-11-27");
	});

	it("begrenzt zu große Zeiträume, ohne Nulltage zu verlieren", () => {
		const tage = taeglicheStatistik(
			statistik,
			{ von: "2020-01-01", bis: "2026-11-27" },
			jetzt,
		);

		expect(tage).toHaveLength(366);
		expect(tage[0]).toEqual({ datum: "2025-11-27", baeume: 0, umsatz: 0 });
		expect(tage.at(-1)).toEqual({
			datum: "2026-11-27",
			baeume: 2,
			umsatz: 100,
		});
	});
});
