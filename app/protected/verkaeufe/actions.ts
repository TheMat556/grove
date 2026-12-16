"use server";

import { revalidatePath } from "next/cache";
import { mitAnfrage } from "@/lib/data/anfrage-journal";
import { assertDarfAendern } from "@/lib/data/session";
import {
	createVerkaufMitPositionen,
	deleteVerkaufMitPositionen,
	updateVerkaufMitPositionen,
} from "@/lib/data/verkauf";
import { uuidSchema } from "@/lib/schemas/common";
import {
	parseVerkaufFormular,
	preisGesamt,
	type VerkaufFormInput,
} from "@/lib/schemas/verkauf";
import type { Tables } from "@/lib/supabase/database.types";
import type { EntityFormState } from "../_crud/entity-actions";

/** Zustand der Verkauf-Formulare: Erfolg plus gespeicherter Verkauf. */
export type VerkaufFormState = EntityFormState & {
	/** Gespeicherter Verkauf für Reservierungsschritt und „Zurück zum Verkauf". */
	verkauf?: Tables<"tb_verkauf">;
	/** Validierte Positionen des gespeicherten Verkaufs. */
	positionen?: VerkaufFormInput["positionen"];
};

/**
 * Legt einen Verkauf inkl. Positionen an. profil_id und preis_gesamt werden
 * serverseitig bestimmt (Summe der Positionen), nicht vom Client übernommen.
 */
async function createVerkaufAction(
	_prevState: VerkaufFormState,
	formData: FormData,
): Promise<VerkaufFormState> {
	const parsed = parseVerkaufFormular(formData);
	if (!parsed.ok) return parsed.state;

	const { positionen, ...kopf } = parsed.data;

	const antwort = await mitAnfrage(formData, async () => {
		try {
			await assertDarfAendern();
			const verkauf = await createVerkaufMitPositionen(
				{
					...kopf,
					reservierung_id: null,
					preis_gesamt: preisGesamt(positionen),
				},
				positionen,
			);
			return { success: true, verkauf, positionen };
		} catch (e) {
			return {
				message:
					e instanceof Error
						? e.message
						: "Verkauf konnte nicht angelegt werden.",
			};
		}
	});
	if ("success" in antwort) revalidatePath("/protected/verkaeufe");
	return antwort;
}

/** Ändert Kopf (Stand, Aktion, Anmerkung) und ersetzt die Positionen. */
async function updateVerkaufAction(
	_prevState: VerkaufFormState,
	formData: FormData,
): Promise<VerkaufFormState> {
	const id = uuidSchema.safeParse(formData.get("id"));
	if (!id.success) return { message: "Verkauf fehlt." };

	const parsed = parseVerkaufFormular(formData);
	if (!parsed.ok) return parsed.state;

	const { positionen, ...kopf } = parsed.data;

	const antwort = await mitAnfrage(formData, async () => {
		try {
			await assertDarfAendern();
			const verkauf = await updateVerkaufMitPositionen(
				id.data,
				kopf,
				positionen,
			);
			return { success: true, verkauf, positionen };
		} catch (e) {
			return {
				message:
					e instanceof Error
						? e.message
						: "Verkauf konnte nicht aktualisiert werden.",
			};
		}
	});
	if ("success" in antwort) revalidatePath("/protected/verkaeufe");
	return antwort;
}

/** Löscht einen Verkauf samt Positionen. */
async function deleteVerkaufAction(formData: FormData): Promise<void> {
	const id = uuidSchema.safeParse(formData.get("id"));
	if (!id.success) return;

	await assertDarfAendern();
	await deleteVerkaufMitPositionen(id.data);
	revalidatePath("/protected/verkaeufe");
}

export { createVerkaufAction, deleteVerkaufAction, updateVerkaufAction };
