/**
 * Such- und Filterlogik für Listen-Seiten.
 *
 * Die Werte kommen aus Next.js `searchParams`: ein Parameter ist ein String,
 * bei Mehrfachauswahl ein Array. Alles hier ist rein und ohne React/Next-
 * Abhängigkeit, damit es serverseitig filtert und isoliert testbar bleibt.
 */

export type ParamWert = string | string[] | undefined;

/** Query-Parameter des Suchfelds. */
export const SUCH_PARAM = "q";

export type SuchParams = Record<string, ParamWert>;

/** Query-Parameter der Seitennummer (1-basiert) und der Einträge pro Seite. */
export const SEITE_PARAM = "seite";
export const PRO_SEITE_PARAM = "pro-seite";

/** Auswählbare Einträge pro Seite. */
export const SEITENGROESSEN = [10, 25, 50, 100] as const;
export const STANDARD_SEITENGROESSE: number = SEITENGROESSEN[0];

export type FilterOption = {
	value: string;
	/** Anzeigetext, z. B. „Baum“ statt „baum“. */
	label: string;
	/** Anzahl der Zeilen mit diesem Wert (vor dem Filtern gezählt). */
	anzahl: number;
};

/** Eine Filtergruppe im Dropdown, z. B. „Art“ mit Baum/Kreuz. */
export type FilterDefinition = {
	key: string;
	label: string;
	optionen: FilterOption[];
};

/** Erster nicht-leerer Wert eines Query-Parameters. */
export function paramWert(wert: ParamWert): string | undefined {
	const erster = Array.isArray(wert) ? wert[0] : wert;
	const getrimmt = erster?.trim();
	return getrimmt ? getrimmt : undefined;
}

/** Alle deduplizierten, nicht-leeren Werte eines Mehrfach-Parameters. */
export function paramWerte(wert: ParamWert): string[] {
	const liste = Array.isArray(wert) ? wert : wert === undefined ? [] : [wert];
	return [...new Set(liste.map((eintrag) => eintrag.trim()).filter(Boolean))];
}

/** Suchbegriff und aktive Filterwerte einer Listen-Seite. */
export type FilterEingabe = { q?: string; filter: Record<string, string[]> };

/**
 * Suchbegriff (`q`), aktive Filterwerte, Seitennummer/-größe und übrige
 * Query-Parameter lesen. `zusaetzlicheAusschluesse` enthält weitere Parameter,
 * die nicht in `weitere` gehören (z. B. die Fehlermeldung der Import-Seite).
 */
export function leseSuchZustand(
	params: SuchParams,
	keys: readonly string[],
	zusaetzlicheAusschluesse: readonly string[] = [],
) {
	return {
		q: paramWert(params[SUCH_PARAM]) ?? "",
		aktiv: Object.fromEntries(
			keys.map((key) => [key, paramWerte(params[key])]),
		),
		seite: positiveGanzzahl(paramWert(params[SEITE_PARAM]), 1),
		proSeite: leseProSeite(paramWert(params[PRO_SEITE_PARAM])),
		weitere: restlicheParams(params, [
			SUCH_PARAM,
			...keys,
			...zusaetzlicheAusschluesse,
		]),
	};
}

/** Positive Ganzzahl aus einem Query-Parameter, sonst `standard`. */
function positiveGanzzahl(wert: string | undefined, standard: number): number {
	const zahl = Number(wert);
	return Number.isInteger(zahl) && zahl > 0 ? zahl : standard;
}

/** Gültige Seitengröße aus einem Query-Parameter; unbekannte Werte = Standard. */
function leseProSeite(wert: string | undefined): number {
	const zahl = Number(wert);
	return (SEITENGROESSEN as readonly number[]).includes(zahl)
		? zahl
		: STANDARD_SEITENGROESSE;
}

export type Seitenteil<T> = {
	/** Zeilen der aktuellen Seite. */
	zeilen: T[];
	/** Geklemmte, 1-basierte Seitennummer. */
	seite: number;
	seiten: number;
	proSeite: number;
	gesamt: number;
};

/**
 * Schneidet die aktuelle Seite aus den bereits gefilterten Zeilen. Eine zu
 * große Seitennummer (etwa nach dem Filtern oder aus einem alten Link) fällt
 * auf die letzte Seite zurück statt auf eine leere Tabelle.
 */
export function schneideSeite<T>(
	zeilen: readonly T[],
	{ seite, proSeite }: { seite: number; proSeite: number },
): Seitenteil<T> {
	const gesamt = zeilen.length;
	const seiten = Math.max(1, Math.ceil(gesamt / proSeite));
	const aktuelle = Math.min(Math.max(seite, 1), seiten);
	const von = (aktuelle - 1) * proSeite;

	return {
		zeilen: zeilen.slice(von, von + proSeite),
		seite: aktuelle,
		seiten,
		proSeite,
		gesamt,
	};
}

/**
 * Normalisiert Text für den Vergleich: Kleinschreibung, ohne Diakritika,
 * „ß“ als „ss“ (damit „Straße“ auch „Strasse“ findet).
 */
export function normalisiere(text: string | null | undefined): string {
	return (text ?? "")
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/ß/g, "ss")
		.trim();
}

export type ZeilenSuche<T> = {
	/** Felder, in denen der Suchbegriff vorkommen darf. */
	suche: (zeile: T) => Array<string | null | undefined>;
	/**
	 * Wert je Filtergruppe. Die Werte einer Gruppe werden ODER-verknüpft,
	 * verschiedene Gruppen UND-verknüpft.
	 */
	filter: Record<string, (zeile: T) => string | null | undefined>;
};

/**
 * Filtert Zeilen nach Suchbegriff und aktiven Filtern.
 *
 * Der Suchbegriff wird in Wörter zerlegt; jede Zeile muss alle Wörter in
 * mindestens einem der Suchfelder enthalten (Reihenfolge egal).
 */
export function filtereZeilen<T>(
	zeilen: readonly T[],
	{ q, filter }: { q?: string; filter: Record<string, string[]> },
	{ suche, filter: filterWert }: ZeilenSuche<T>,
): T[] {
	const woerter = normalisiere(q).split(/\s+/).filter(Boolean);

	return zeilen.filter((zeile) => {
		if (woerter.length > 0) {
			const heuhaufen = normalisiere(
				suche(zeile)
					.map((feld) => feld ?? "")
					.join(" "),
			);
			if (!woerter.every((wort) => heuhaufen.includes(wort))) {
				return false;
			}
		}

		for (const [key, werte] of Object.entries(filter)) {
			if (werte.length === 0) continue;
			const wert = filterWert[key](zeile) ?? "";
			if (!werte.some((eintrag) => filterWertGleich(eintrag, wert))) {
				return false;
			}
		}

		return true;
	});
}

/** Query-Parameter, die weder Suche noch Filter sind, bleiben beim Filtern erhalten. */
export function restlicheParams(
	params: SuchParams,
	ausschluss: readonly string[],
): Record<string, string> {
	return Object.fromEntries(
		Object.entries(params)
			.filter(([key]) => !ausschluss.includes(key))
			.map(([key, wert]) => [key, paramWert(wert)])
			.filter((eintrag): eintrag is [string, string] => Boolean(eintrag[1])),
	);
}

/** Baut die Listen-URL aus Suchbegriff, aktiven Filtern und übrigen Parametern. */
export function listeUrl(
	pathname: string,
	q: string | undefined,
	filter: Record<string, string[]>,
	weitereParams: Record<string, string> = {},
): string {
	const params = new URLSearchParams(weitereParams);
	const suchbegriff = q?.trim();
	if (suchbegriff) params.set(SUCH_PARAM, suchbegriff);
	for (const [key, werte] of Object.entries(filter)) {
		params.delete(key);
		for (const wert of werte) params.append(key, wert);
	}
	const query = params.toString();
	return query ? `${pathname}?${query}` : pathname;
}

/** Gleichheit von Filterwerten – normalisiert wie filtereZeilen. */
const filterWertGleich = (a: string, b: string) =>
	normalisiere(a) === normalisiere(b);

/** Prüft, ob ein Filterwert aktiv ist. */
export function istFilterAktiv(
	filter: Record<string, string[]>,
	key: string,
	value: string,
): boolean {
	return (filter[key] ?? []).some((eintrag) =>
		filterWertGleich(eintrag, value),
	);
}

/** Schaltet einen Filterwert um; die Werte einer Gruppe sind eine Mehrfachauswahl. */
export function schalteFilter(
	filter: Record<string, string[]>,
	key: string,
	value: string,
): Record<string, string[]> {
	const aktuell = filter[key] ?? [];
	const neu = istFilterAktiv(filter, key, value)
		? aktuell.filter((eintrag) => !filterWertGleich(eintrag, value))
		: [...aktuell, value];
	return { ...filter, [key]: neu };
}

const collator = new Intl.Collator("de", {
	sensitivity: "base",
	numeric: true,
});

/**
 * Baut die Optionsliste einer Filtergruppe aus den vorhandenen Daten und
 * zählt, wie viele Zeilen welchen Wert haben. Leere Werte entfallen.
 */
export function filterOptionen<T>(
	zeilen: readonly T[],
	wert: (zeile: T) => string | null | undefined,
	labels: Record<string, string> = {},
): FilterOption[] {
	const anzahl = new Map<string, number>();
	for (const zeile of zeilen) {
		const eintrag = wert(zeile)?.trim();
		if (!eintrag) continue;
		anzahl.set(eintrag, (anzahl.get(eintrag) ?? 0) + 1);
	}

	return [...anzahl.entries()]
		.map(([value, anzahlWert]) => ({
			value,
			label: Object.hasOwn(labels, value) ? labels[value] : value,
			anzahl: anzahlWert,
		}))
		.sort((a, b) => collator.compare(a.label, b.label));
}
