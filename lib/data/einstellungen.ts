import "server-only";
import { cache } from "react";
import {
	AnfrageKonfliktError,
	type SchreibOptionen,
} from "@/lib/data/anfrage-schutz";
import type { EinstellungenUpdate } from "@/lib/schemas/einstellungen";
import type { Tables } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

export type Einstellungen = Tables<"tb_einstellungen">;

/** tb_einstellungen hat genau eine Zeile (id = 1, per CHECK erzwungen). */
const EINZELNE_ZEILE = 1;

/** Globale Einstellungen; pro Request memoisiert. */
export const getEinstellungen = cache(async (): Promise<Einstellungen> => {
	const supabase = await createClient();
	const { data, error } = await supabase
		.from("tb_einstellungen")
		.select("*")
		.eq("id", EINZELNE_ZEILE)
		.single();

	if (error) {
		throw new Error(
			`Einstellungen konnten nicht geladen werden: ${error.message}`,
		);
	}

	return data;
});

/** Schreibt die geänderten Einstellungen in die eine Zeile. */
export async function updateEinstellungen(
	input: EinstellungenUpdate,
	optionen: SchreibOptionen = {},
): Promise<void> {
	const supabase = await createClient();
	let abfrage = supabase
		.from("tb_einstellungen")
		.update(
			optionen.schluessel
				? { ...input, anfrage_schluessel: optionen.schluessel }
				: input,
		)
		.eq("id", EINZELNE_ZEILE);
	if (optionen.version !== undefined) {
		abfrage = abfrage.eq("version", optionen.version);
	}
	const { data, error } = await abfrage.select("id").maybeSingle();

	if (error) {
		throw new Error(
			`Einstellungen konnten nicht gespeichert werden: ${error.message}`,
		);
	}
	if (data) return;

	if (optionen.schluessel) {
		const { data: vorhanden, error: leseFehler } = await supabase
			.from("tb_einstellungen")
			.select("id")
			.eq("anfrage_schluessel", optionen.schluessel)
			.maybeSingle();
		if (!leseFehler && vorhanden) return;
	}
	if (optionen.version !== undefined) {
		throw new AnfrageKonfliktError(
			"Einstellungen wurden inzwischen geändert. Bitte neu laden.",
		);
	}
	throw new Error("Einstellungen konnten nicht gespeichert werden.");
}
