import { ladeAlleSeiten } from "@/lib/data/pagination";
import { getCurrentProfilId } from "@/lib/data/session";
import { toIsoDate } from "@/lib/saison";
import { createClient } from "@/lib/supabase/server";

export type EinsatzMitNamen = {
	id: string;
	von: string;
	bis: string | null;
	stand: { bezeichnung: string } | null;
	profil: { name: string } | null;
};

/** Einsätze einer Saison, neueste zuerst, mit Stand- und Profilname. */
export async function getEinsaetzeBySaisonId(
	saisonId: string,
): Promise<EinsatzMitNamen[]> {
	const supabase = await createClient();
	// `id` als zweites Sortierkriterium: stabile Seiten über den 1000er-Block
	// hinaus (mehrere Profile können am selben Tag eingesetzt sein).
	const zeilen = await ladeAlleSeiten(
		(von, bis) =>
			supabase
				.from("tb_einsatz")
				.select(
					"id, von, bis, stand:tb_stand(bezeichnung), profil:tb_profil(name)",
				)
				.eq("saison_id", saisonId)
				.order("von", { ascending: false })
				.order("id")
				.range(von, bis),
		"Einsätze konnten nicht geladen werden",
	);
	return zeilen as EinsatzMitNamen[];
}

/**
 * Heutiger Stand des angemeldeten Profils laut Einsatz; ein laufender
 * Zeitraum mit offenem Ende (bis NULL) zählt ebenfalls. Ohne Einsatz null.
 */
export async function getHeutigerEinsatzStand(): Promise<string | null> {
	const profilId = await getCurrentProfilId();
	const heute = toIsoDate(new Date());
	const supabase = await createClient();
	const { data, error } = await supabase
		.from("tb_einsatz")
		.select("stand_id")
		.eq("profil_id", profilId)
		.lte("von", heute)
		.or(`bis.gte.${heute},bis.is.null`)
		.order("von", { ascending: false })
		.limit(1);
	// Vorauswahl ist Kosmetik: ein Fehler hier darf die Seite nicht killen.
	if (error) return null;
	return data?.[0]?.stand_id ?? null;
}
