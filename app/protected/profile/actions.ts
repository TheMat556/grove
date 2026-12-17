"use server";

import type { SchreibOptionen } from "@/lib/data/anfrage-schutz";
import { createProfilMitAuth, updateProfil } from "@/lib/data/profil";
import { getCurrentProfil } from "@/lib/data/session";
import {
	profilCreateSchema,
	profilFormInput,
	profilUpdateSchema,
} from "@/lib/schemas/profil";
import {
	createEntityActions,
	type EntityFormState,
} from "../_crud/entity-actions";

export type ProfilFormState = EntityFormState;

const { createAction: createProfilAction, updateAction: updateProfilAction } =
	createEntityActions({
		insertSchema: profilCreateSchema,
		updateSchema: profilUpdateSchema,
		mapInput: profilFormInput,
		// Profilzeilen sind User-Konten: nur Admins legen neue an.
		create: async (input) => {
			const current = await getCurrentProfil();
			if (current.rolle !== "admin") {
				throw new Error("Keine Berechtigung.");
			}
			return createProfilMitAuth(input);
		},
		// Admins dürfen alles, Mitarbeitende nur sich selbst. Die Rolle geht
		// nur für Admins durch (DB-Trigger prüft zusätzlich).
		update: async (id, input, optionen?: SchreibOptionen) => {
			const current = await getCurrentProfil();
			if (current.rolle !== "admin" && current.id !== id) {
				throw new Error("Keine Berechtigung.");
			}
			// Ohne Admin-Recht wird die Rolle verworfen statt vom Client übernommen.
			const werte =
				current.rolle === "admin" ? input : { ...input, rolle: undefined };
			return optionen
				? updateProfil(id, werte, optionen)
				: updateProfil(id, werte);
		},
		labels: { singular: "Profil" },
		revalidatePath: "/protected/profile",
	});

export { createProfilAction, updateProfilAction };
