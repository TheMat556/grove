"use server";

import { revalidatePath } from "next/cache";
import { mitAnfrage } from "@/lib/data/anfrage-journal";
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

	const antwort = await mitAnfrage(formData, async () => {
		try {
			// Anmeldung prüfen, zusätzlich zum Proxy – wie bei den CRUD-Actions.
			await assertDarfAendern();
			await updateEinstellungen(parsed.data);
		} catch (e) {
			return {
				message:
					e instanceof Error
						? e.message
						: "Einstellungen konnten nicht gespeichert werden.",
			};
		}

		return { success: true };
	});
	if ("success" in antwort) {
		revalidatePath("/protected/einstellungen");
		// Das Dashboard zeigt die SMS-Konfiguration als Hinweis an.
		revalidatePath("/protected");
	}
	return antwort;
}
