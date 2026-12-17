"use server";

import { revalidatePath } from "next/cache";
import {
	anfrageSchluessel,
	anfrageVersion,
	istAnfrageKonflikt,
} from "@/lib/data/anfrage-schutz";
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
	const kopfMitPreis = {
		...kopf,
		reservierung_id: null,
		preis_gesamt: preisGesamt(positionen),
	};
	const schluessel = anfrageSchluessel(formData);

	try {
		await assertDarfAendern();
		const verkauf = schluessel
			? await createVerkaufMitPositionen(kopfMitPreis, positionen, {
					schluessel,
				})
			: await createVerkaufMitPositionen(kopfMitPreis, positionen);
		revalidatePath("/protected/verkaeufe");
		return { success: true, verkauf, positionen };
	} catch (e) {
		return {
			message:
				e instanceof Error
					? e.message
					: "Verkauf konnte nicht angelegt werden.",
			...(istAnfrageKonflikt(e) ? { endgueltig: true } : {}),
		};
	}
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
	const schluessel = anfrageSchluessel(formData);
	const version = anfrageVersion(formData);
	if (schluessel && version === undefined) {
		return {
			message: "Verkauf konnte nicht aktualisiert werden: Version fehlt.",
			endgueltig: true,
		};
	}

	try {
		await assertDarfAendern();
		const verkauf = schluessel
			? await updateVerkaufMitPositionen(id.data, kopf, positionen, {
					schluessel,
					version,
				})
			: await updateVerkaufMitPositionen(id.data, kopf, positionen);
		revalidatePath("/protected/verkaeufe");
		return { success: true, verkauf, positionen };
	} catch (e) {
		return {
			message:
				e instanceof Error
					? e.message
					: "Verkauf konnte nicht aktualisiert werden.",
			...(istAnfrageKonflikt(e) ? { endgueltig: true } : {}),
		};
	}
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
