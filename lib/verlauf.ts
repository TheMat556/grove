import { toIsoDate } from "@/lib/saison";

/**
 * Summen pro Kalendertag (Betriebs-Zeitzone) der letzten `tage` Tage,
 * lückenlos mit 0 gefüllt; `beträge[i]` gehört zu `zeitpunkte[i]`.
 * Zeitstempel und reine ISO-Daten sind erlaubt.
 */
export function summenProTag(
	zeitpunkte: string[],
	betraege: number[],
	tage: number,
	now = new Date(),
): number[] {
	const heute = new Date(`${toIsoDate(now)}T00:00:00Z`).getTime();
	const werte = Array.from({ length: tage }, () => 0);

	for (let i = 0; i < zeitpunkte.length; i++) {
		const tag = new Date(
			`${toIsoDate(new Date(zeitpunkte[i]))}T00:00:00Z`,
		).getTime();
		const diff = (heute - tag) / 86_400_000;
		if (diff >= 0 && diff < tage) werte[tage - 1 - diff] += betraege[i];
	}

	return werte;
}

/**
 * Anzahl Ereignisse pro Kalendertag (Betriebs-Zeitzone) der letzten `tage` Tage,
 * lückenlos mit 0 gefüllt. `zeitpunkte` dürfen Zeitstempel oder ISO-Daten sein.
 */
export function zaehlungenProTag(
	zeitpunkte: string[],
	tage: number,
	now = new Date(),
): number[] {
	return summenProTag(
		zeitpunkte,
		zeitpunkte.map(() => 1),
		tage,
		now,
	);
}
