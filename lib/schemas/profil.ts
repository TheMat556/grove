import { z } from "zod";
import { uuidSchema } from "@/lib/schemas/common";

export const profilSchema = z.object({
	id: uuidSchema,
	name: z.string().min(1, "Name ist erforderlich."),
	// 'gast': Selbst-Registrierte bis zur Beförderung durch einen Admin (nur lesend).
	rolle: z.enum(["admin", "mitarbeiter", "gast"]),
	telefon: z.string().nullable(),
	aktiv: z.boolean(),
	erstellt_am: z.string().datetime(),
});

export type Rolle = z.infer<typeof profilSchema>["rolle"];

/** Anzeige-Labels der Rollen – eine Quelle für Liste, Filter und Formular. */
export const ROLLE_LABELS: Record<Rolle, string> = {
	gast: "Gast",
	mitarbeiter: "Mitarbeitend",
	admin: "Admin",
};

/** Label zur Rolle; unbekannte Werte (Alt-Daten) fallen auf den Rohwert zurück. */
export function rolleLabel(rolle: string): string {
	return ROLLE_LABELS[rolle as Rolle] ?? rolle;
}

export const profilInsertSchema = profilSchema.omit({
	id: true,
	erstellt_am: true,
});

/**
 * Eingabe zum Anlegen eines Profils: zusätzlich zu den tb_profil-Spalten
 * braucht es die Zugangsdaten für den neuen auth.users-Eintrag.
 */
export const profilCreateSchema = profilInsertSchema.extend({
	email: z.email("Gültige E-Mail-Adresse erforderlich."),
	passwort: z.string().min(8, "Passwort muss mindestens 8 Zeichen haben."),
});

export type Profil = z.infer<typeof profilSchema>;
export type ProfilInsert = z.infer<typeof profilInsertSchema>;
export type ProfilCreate = z.infer<typeof profilCreateSchema>;

/**
 * Bearbeitbare Felder für Updates: Name, Telefon, Aktiv-Status – und die
 * Rolle, die aber nur für Admins durchgeht (update() entfernt sie sonst; die
 * DB prüft über trg_rolle_nur_admin noch einmal nach).
 */
export const profilUpdateSchema = profilInsertSchema
	.partial()
	.pick({ name: true, telefon: true, aktiv: true, rolle: true });

/**
 * FormData → Eingabeobjekt für Anlegen und Bearbeiten. Felder, die es im
 * jeweiligen Modus nicht gibt, liefern null und werden vom Schema verworfen.
 */
export function profilFormInput(formData: FormData) {
	return {
		name: formData.get("name"),
		telefon: formData.get("telefon") || null,
		aktiv: formData.get("aktiv") === "on",
		email: formData.get("email"),
		passwort: formData.get("passwort"),
		// Leeres Feld -> undefined (Rolle unverändert), nicht null.
		rolle: formData.get("rolle") || undefined,
	};
}
