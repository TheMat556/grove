import { describe, expect, it } from "vitest";
import { ladeAlleSeiten, SEITENGROESSE } from "./pagination";

const zeile = (index: number) => ({ id: `z-${index}` });

describe("ladeAlleSeiten", () => {
	it("lädt alle Seiten, bis eine kürzer als die Seitengröße ist", async () => {
		const alle = Array.from({ length: SEITENGROESSE + 2 }, (_, index) =>
			zeile(index),
		);
		const aufrufe: Array<[number, number]> = [];

		const zeilen = await ladeAlleSeiten((von, bis) => {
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
		const alle = Array.from({ length: SEITENGROESSE }, (_, index) =>
			zeile(index),
		);
		let aufrufe = 0;

		const zeilen = await ladeAlleSeiten(() => {
			aufrufe++;
			return Promise.resolve({
				data: aufrufe === 1 ? alle : [],
				error: null,
			});
		}, "Fehler");

		expect(zeilen).toHaveLength(SEITENGROESSE);
		expect(aufrufe).toBe(2);
	});

	it("liefert eine Zeile nur einmal, wenn sie zwischen den Seiten verrutscht", async () => {
		const seite1 = Array.from({ length: SEITENGROESSE }, (_, index) =>
			zeile(index),
		);
		// Ein Insert vor Seite 1 schiebt alle Zeilen um eins: die letzte Zeile
		// von Seite 1 erscheint am Anfang von Seite 2 noch einmal, danach folgen
		// die eigentlich neuen Zeilen.
		const seite2 = [
			seite1.at(-1)!,
			...Array.from({ length: 10 }, (_, index) => zeile(SEITENGROESSE + index)),
		];

		let aufrufe = 0;
		const zeilen = await ladeAlleSeiten(() => {
			aufrufe++;
			return Promise.resolve({
				data: aufrufe === 1 ? seite1 : seite2,
				error: null,
			});
		}, "Fehler");

		expect(zeilen).toHaveLength(SEITENGROESSE + 10);
		expect(
			zeilen.filter((eintrag) => eintrag.id === seite1.at(-1)!.id),
		).toHaveLength(1);
	});

	it("wirft den Fehler mit Kontext", async () => {
		await expect(
			ladeAlleSeiten(
				() => Promise.resolve({ data: null, error: { message: "kaputt" } }),
				"Laden fehlgeschlagen",
			),
		).rejects.toThrow("Laden fehlgeschlagen: kaputt");
	});

	it("liefert eine leere Liste ohne Treffer", async () => {
		const zeilen = await ladeAlleSeiten(
			() => Promise.resolve({ data: [], error: null }),
			"Fehler",
		);

		expect(zeilen).toEqual([]);
	});
});
