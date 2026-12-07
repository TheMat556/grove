/**
 * PostgREST (und damit Supabase) liefert pro Anfrage höchstens `max-rows`
 * Zeilen — Default 1000. Ohne Paginierung fehlen bei größeren Saisons still
 * Datensätze, obwohl die Abfrage „erfolgreich" ist.
 */
export const SEITENGROESSE = 1000;

type Seite<T> = {
	data: T[] | null;
	error: { message: string } | null;
};

/**
 * Lädt alle Zeilen einer Abfrage seitenweise über `.range()`.
 *
 * `ladeSeite` muss stabil sortieren (z. B. zusätzlich nach `id`). Wird
 * währenddessen geschrieben, verrutscht das Offset trotzdem: eine Zeile steht
 * dann auf zwei Seiten. Deshalb wird nach `id` entdoppelt; die zuerst gesehene
 * Zeile behält ihre Position in der Reihenfolge. `fehlermeldung` wird dem
 * DB-Fehlertext vorangestellt.
 */
export async function ladeAlleSeiten<T extends { id: string }>(
	ladeSeite: (von: number, bis: number) => PromiseLike<Seite<T>>,
	fehlermeldung: string,
): Promise<T[]> {
	const zeilen = new Map<string, T>();

	for (let von = 0; ; von += SEITENGROESSE) {
		const { data, error } = await ladeSeite(von, von + SEITENGROESSE - 1);
		if (error) throw new Error(`${fehlermeldung}: ${error.message}`);

		const seite = data ?? [];
		for (const zeile of seite) zeilen.set(zeile.id, zeile);
		if (seite.length < SEITENGROESSE) return [...zeilen.values()];
	}
}
