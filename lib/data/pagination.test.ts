import { describe, expect, it } from "vitest";
import { ladeAlleSeiten, SEITENGROESSE } from "./pagination";

describe("ladeAlleSeiten", () => {
	it("lädt alle Seiten, bis eine kürzer als die Seitengröße ist", async () => {
		const alle = Array.from({ length: SEITENGROESSE + 2 }, (_, index) => index);
		const aufrufe: Array<[number, number]> = [];

		const zeilen = await ladeAlleSeiten<number>((von, bis) => {
			aufrufe.push([von, bis]);
			return Promise.resolve({ data: alle.slice(von, bis + 1), error: null });
		}, "Laden fehlgeschlagen");

		expect(zeilen).toEqual(alle);
		expect(aufrufe).toEqual([
			[0, SEITENGROESSE - 1],
			[SEITENGROESSE, SEITENGROESSE * 2 - 1],
		]);
	});

	it("fragt nach einer vollen Seite ein weiteres Mal nach", async () => {
		const alle = Array.from({ length: SEITENGROESSE }, (_, index) => index);
		let aufrufe = 0;

		const zeilen = await ladeAlleSeiten<number>(() => {
			aufrufe++;
			return Promise.resolve({
				data: aufrufe === 1 ? alle : [],
				error: null,
			});
		}, "Fehler");

		expect(zeilen).toHaveLength(SEITENGROESSE);
		expect(aufrufe).toBe(2);
	});

	it("wirft den Fehler mit Kontext", async () => {
		await expect(
			ladeAlleSeiten<number>(
				() => Promise.resolve({ data: null, error: { message: "kaputt" } }),
				"Laden fehlgeschlagen",
			),
		).rejects.toThrow("Laden fehlgeschlagen: kaputt");
	});

	it("liefert eine leere Liste ohne Treffer", async () => {
		const zeilen = await ladeAlleSeiten<number>(
			() => Promise.resolve({ data: [], error: null }),
			"Fehler",
		);

		expect(zeilen).toEqual([]);
	});
});
