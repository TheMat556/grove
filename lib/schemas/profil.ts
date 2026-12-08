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
