import { describe, expect, it } from "vitest";
import {
	filtereZeilen,
	filterOptionen,
	istFilterAktiv,
	leseSuchZustand,
	listeUrl,
	normalisiere,
	paramWert,
	paramWerte,
	restlicheParams,
	schalteFilter,
	schneideSeite,
} from "./filter";

const zeilen = [
	{ name: "Nordmanntanne", art: "Baum", ort: "Wien" },
	{ name: "Blaufichte", art: "Baum", ort: "Graz" },
	{ name: "Kreuz Eiche", art: "Kreuz", ort: "Wien" },
];

const konfiguration = {
	suche: (zeile: (typeof zeilen)[number]) => [zeile.name, zeile.art],
	filter: {
		art: (zeile: (typeof zeilen)[number]) => zeile.art,
		ort: (zeile: (typeof zeilen)[number]) => zeile.ort,
	},
};

describe("normalisiere", () => {
	it("macht die Suche groß-/kleinschreibungs- und umlautunabhängig", () => {
		expect(normalisiere("  Stände ")).toBe("stande");
		expect(normalisiere("Straße")).toBe("strasse");
	});

	it("verkraftet null und undefined", () => {
		expect(normalisiere(null)).toBe("");
		expect(normalisiere(undefined)).toBe("");
	});
});

describe("paramWert", () => {
	it("nimmt den ersten Wert eines Arrays", () => {
		expect(paramWert(["a", "b"])).toBe("a");
	});

	it("ignoriert leere und Whitespace-Werte", () => {
		expect(paramWert("  ")).toBeUndefined();
		expect(paramWert([])).toBeUndefined();
		expect(paramWert(undefined)).toBeUndefined();
	});
});

describe("paramWerte", () => {
	it("trimmt, entdoppelt und verwirft Leeres", () => {
		expect(paramWerte([" Baum ", "Baum", "", "Kreuz"])).toEqual([
			"Baum",
			"Kreuz",
		]);
	});
});

describe("leseSuchZustand", () => {
	it("liest Suchbegriff, Filterschlüssel und übrige Parameter", () => {
		expect(
			leseSuchZustand({ q: " tanne ", typ: ["Baum"], ort: "Wien" }, ["typ"]),
		).toEqual({
			q: "tanne",
			aktiv: { typ: ["Baum"] },
			seite: 1,
			proSeite: 10,
			weitere: { ort: "Wien" },
		});
	});

	it("liest Seitennummer und Seitengröße, ungültige Werte fallen auf den Standard", () => {
		expect(
			leseSuchZustand({ seite: "3", "pro-seite": "25" }, []),
		).toMatchObject({ seite: 3, proSeite: 25 });
		expect(leseSuchZustand({ seite: "0", "pro-seite": "7" }, [])).toMatchObject(
			{ seite: 1, proSeite: 10 },
		);
	});

	it("blendet zusätzlich angegebene Parameter aus", () => {
		expect(
			leseSuchZustand(
				{ q: "tanne", art: "Baum", error: "kaputt", neu: "1" },
				["art"],
				["error"],
			),
		).toEqual({
			q: "tanne",
			aktiv: { art: ["Baum"] },
			seite: 1,
			proSeite: 10,
			weitere: { neu: "1" },
		});
	});
});

describe("filtereZeilen", () => {
	it("liefert ohne Suchbegriff und Filter alle Zeilen", () => {
		expect(filtereZeilen(zeilen, { filter: {} }, konfiguration)).toHaveLength(
			3,
		);
	});

	it("sucht über alle Felder, unabhängig von Groß-/Kleinschreibung", () => {
		const treffer = filtereZeilen(
			zeilen,
			{ q: "fichte", filter: {} },
			konfiguration,
		);
		expect(treffer.map((zeile) => zeile.name)).toEqual(["Blaufichte"]);
	});

	it("verlangt bei mehreren Wörtern alle Wörter", () => {
		const treffer = filtereZeilen(
			zeilen,
			{ q: "kreuz eiche", filter: {} },
			konfiguration,
		);
		expect(treffer.map((zeile) => zeile.name)).toEqual(["Kreuz Eiche"]);
	});

	it("verknüpft Werte einer Gruppe mit ODER", () => {
		const treffer = filtereZeilen(
			zeilen,
			{ filter: { art: ["Baum", "Kreuz"] } },
			konfiguration,
		);
		expect(treffer).toHaveLength(3);
	});

	it("verknüpft verschiedene Gruppen mit UND", () => {
		const treffer = filtereZeilen(
			zeilen,
			{ filter: { art: ["Baum"], ort: ["Wien"] } },
			konfiguration,
		);
		expect(treffer.map((zeile) => zeile.name)).toEqual(["Nordmanntanne"]);
	});

	it("kombiniert Suche und Filter", () => {
		const treffer = filtereZeilen(
			zeilen,
			{ q: "baum", filter: { ort: ["Graz"] } },
			konfiguration,
		);
		expect(treffer.map((zeile) => zeile.name)).toEqual(["Blaufichte"]);
	});

	it("ignoriert Filtergruppen ohne aktive Werte", () => {
		expect(
			filtereZeilen(zeilen, { filter: { art: [] } }, konfiguration),
		).toHaveLength(3);
	});
});

describe("filterOptionen", () => {
	it("zählt Werte, übersetzt Labels und sortiert deutsch", () => {
		expect(filterOptionen(zeilen, (zeile) => zeile.art)).toEqual([
			{ value: "Baum", label: "Baum", anzahl: 2 },
			{ value: "Kreuz", label: "Kreuz", anzahl: 1 },
		]);
	});

	it("nutzt eigene Labels", () => {
		const optionen = filterOptionen(zeilen, (zeile) => zeile.ort, {
			Wien: "Wien (Stadt)",
		});
		expect(optionen.map((option) => option.label)).toEqual([
			"Graz",
			"Wien (Stadt)",
		]);
	});

	it("überspringt leere Werte", () => {
		const mitLeerwerten = [
			{ name: "A", art: "" },
			{ name: "B", art: null },
			{ name: "C", art: "Baum" },
		];
		expect(filterOptionen(mitLeerwerten, (zeile) => zeile.art)).toHaveLength(1);
	});
});

describe("restlicheParams", () => {
	it("behält alle Parameter außer Suche und Filtergruppen", () => {
		expect(
			restlicheParams({ q: "tanne", art: "Baum", neu: "1", leer: "" }, [
				"q",
				"art",
			]),
		).toEqual({ neu: "1" });
	});

	it("übernimmt den ersten Wert eines Mehrfach-Parameters", () => {
		expect(restlicheParams({ sort: ["a", "b"] }, [])).toEqual({ sort: "a" });
	});
});

describe("listeUrl", () => {
	it("baut Suche und Mehrfachfilter in die URL ein", () => {
		expect(
			listeUrl("/protected/produkte", "  tanne ", { art: ["Baum", "Kreuz"] }),
		).toBe("/protected/produkte?q=tanne&art=Baum&art=Kreuz");
	});

	it("lässt leere Suche und Filter weg", () => {
		expect(listeUrl("/protected/produkte", " ", { art: [] })).toBe(
			"/protected/produkte",
		);
	});

	it("behält übrige Parameter und ersetzt alte Filterwerte", () => {
		expect(
			listeUrl("/p", "", { art: ["Baum"] }, { art: "Kreuz", neu: "1" }),
		).toBe("/p?neu=1&art=Baum");
	});
});

describe("istFilterAktiv", () => {
	it("vergleicht normalisiert wie filtereZeilen", () => {
		expect(istFilterAktiv({ art: ["baum"] }, "art", "Baum")).toBe(true);
		expect(istFilterAktiv({ art: [] }, "art", "Baum")).toBe(false);
		expect(istFilterAktiv({}, "art", "Baum")).toBe(false);
	});
});

describe("schalteFilter", () => {
	it("ergänzt und entfernt Werte einer Gruppe", () => {
		expect(schalteFilter({}, "art", "Baum")).toEqual({ art: ["Baum"] });
		expect(schalteFilter({ art: ["Baum"] }, "art", "Baum")).toEqual({
			art: [],
		});
	});

	it("entfernt einen abweichend geschriebenen aktiven Wert", () => {
		expect(schalteFilter({ art: ["baum"] }, "art", "Baum")).toEqual({
			art: [],
		});
	});

	it("lässt andere Gruppen unberührt", () => {
		expect(schalteFilter({ ort: ["Wien"] }, "art", "Baum")).toEqual({
			ort: ["Wien"],
			art: ["Baum"],
		});
	});
});

describe("schneideSeite", () => {
	const viele = Array.from({ length: 23 }, (_, index) => index);

	it("schneidet die gewählte Seite aus und meldet die Seitenzahl", () => {
		expect(schneideSeite(viele, { seite: 2, proSeite: 10 })).toEqual({
			zeilen: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19],
			seite: 2,
			seiten: 3,
			proSeite: 10,
			gesamt: 23,
		});
	});

	it("klemmt eine zu große Seitennummer auf die letzte Seite", () => {
		const teil = schneideSeite(viele, { seite: 9, proSeite: 10 });
		expect(teil.seite).toBe(3);
		expect(teil.zeilen).toEqual([20, 21, 22]);
	});

	it("liefert ohne Zeilen Seite 1 von 1", () => {
		expect(schneideSeite([], { seite: 4, proSeite: 25 })).toEqual({
			zeilen: [],
			seite: 1,
			seiten: 1,
			proSeite: 25,
			gesamt: 0,
		});
	});
});
