"use server";

import { revalidatePath } from "next/cache";
import {
	anfrageSchluessel,
	anfrageVersion,
	istAnfrageKonflikt,
} from "@/lib/data/anfrage-schutz";
import { updateEinstellungen } from "@/lib/data/einstellungen";
import { assertDarfAendern } from "@/lib/data/session";
import {
	einstellungenFormInput,
	einstellungenUpdateSchema,
} from "@/lib/schemas/einstellungen";
import type { EntityFormState } from "../_crud/entity-actions";

/** Speichert die globalen Einstellungen (SMS-Vorlaufzeit und -Uhrzeit). */
export async function updateEinstellungenAction(
	_prevState: EntityFormState,
	formData: FormData,
): Promise<EntityFormState> {
	const parsed = einstellungenUpdateSchema.safeParse(
		einstellungenFormInput(formData),
	);

	if (!parsed.success) {
		return {
			errors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
		};
	}

	const schluessel = anfrageSchluessel(formData);
	const version = anfrageVersion(formData);
	if (schluessel && version === undefined) {
		return {
			message: "Einstellungen konnten nicht gespeichert werden: Version fehlt.",
			endgueltig: true,
		};
	}

	try {
		// Anmeldung prüfen, zusätzlich zum Proxy – wie bei den CRUD-Actions.
		await assertDarfAendern();
		if (schluessel) {
			await updateEinstellungen(parsed.data, { schluessel, version });
		} else {
			await updateEinstellungen(parsed.data);
		}
	} catch (e) {
		return {
			message:
				e instanceof Error
					? e.message
					: "Einstellungen konnten nicht gespeichert werden.",
			...(istAnfrageKonflikt(e) ? { endgueltig: true } : {}),
		};
	}

	revalidatePath("/protected/einstellungen");
	// Das Dashboard zeigt die SMS-Konfiguration als Hinweis an.
	revalidatePath("/protected");
	return { success: true };
}
