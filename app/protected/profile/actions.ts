"use server";

import { createProfilMitAuth, updateProfil } from "@/lib/data/profil";
import { getCurrentProfil } from "@/lib/data/session";
import { profilCreateSchema, profilInsertSchema } from "@/lib/schemas/profil";
import {
	createEntityActions,
	type EntityFormState,
} from "../_crud/entity-actions";

export type ProfilFormState = EntityFormState;

/**
 * Bearbeitbare Felder: Name, Telefon, Aktiv-Status – und die Rolle, die aber
 * nur für Admins durchgeht (update() entfernt sie sonst; die DB prüft über
 * trg_rolle_nur_admin noch einmal nach).
 */
const profilUpdateSchema = profilInsertSchema
	.partial()
	.pick({ name: true, telefon: true, aktiv: true, rolle: true });

/**
 * Ein FormData-Mapping für beide Modi: Felder, die es im jeweiligen Modus nicht
 * gibt, liefert null und werden vom Schema verworfen.
 */
const mapInput = (formData: FormData) => ({
	name: formData.get("name"),
	telefon: formData.get("telefon") || null,
	aktiv: formData.get("aktiv") === "on",
	email: formData.get("email"),
	passwort: formData.get("passwort"),
	// Leeres Feld -> undefined (Rolle unverändert), nicht null.
	rolle: formData.get("rolle") || undefined,
});

const { createAction: createProfilAction, updateAction: updateProfilAction } =
	createEntityActions({
		insertSchema: profilCreateSchema,
		updateSchema: profilUpdateSchema,
		mapInput,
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
		update: async (id, input) => {
			const current = await getCurrentProfil();
			if (current.rolle !== "admin" && current.id !== id) {
				throw new Error("Keine Berechtigung.");
			}
			// Ohne Admin-Recht wird die Rolle verworfen statt vom Client übernommen.
			const werte =
				current.rolle === "admin" ? input : { ...input, rolle: undefined };
			return updateProfil(id, werte);
		},
		labels: { singular: "Profil" },
		revalidatePath: "/protected/profile",
	});

export { createProfilAction, updateProfilAction };
