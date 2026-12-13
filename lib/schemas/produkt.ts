import { z } from "zod";
import { uuidSchema } from "@/lib/schemas/common";

/** Erlaubte Produkt-Arten; auch die Optionen der Art-Auswahl im Formular. */
export const PRODUKT_ARTEN = ["Baum", "Kreuz"] as const;

export const produktSchema = z.object({
	id: uuidSchema,
	art: z.enum(PRODUKT_ARTEN),
	bezeichnung: z.string().min(1, "Bezeichnung erforderlich!"),
	von_cm: z.coerce.number().int().min(1, "Größe von ist erforderlich."),
	bis_cm: z.coerce.number().int().min(1, "Größe bis ist erforderlich."),
});

/**
 * Basis-Insert-Schema (ohne feldübergreifende Regeln). Wird für Teil-Updates
 * genutzt, da .partial() nur auf refinement-freien ZodObjects funktioniert.
 */
export const produktInsertSchema = produktSchema.omit({ id: true });

/**
 * Vollständiges Anlegen: zusätzlich gilt, dass bis_cm nicht kleiner als von_cm
 * sein darf (spiegelt CHECK produkt_cm_bereich_gueltig in der Migration).
 */
export const produktCreateSchema = produktInsertSchema.refine(
	(werte) => werte.bis_cm >= werte.von_cm,
	{
		message: "bis_cm darf nicht kleiner als von_cm sein.",
		path: ["bis_cm"],
	},
);

/**
 * Update: dieselbe CHECK-Regel wie beim Anlegen (gleiche Begründung, eine
 * einzige Heimat für die Regel – die actions-Datei importiert dieses Schema).
 */
export const produktUpdateSchema = produktCreateSchema;

/**
 * FormData → Eingabeobjekt für Anlegen und Bearbeiten. Rohe Strings; z.coerce
 * im Schema parst (leeres Feld -> Feldfehler). Client und Server teilen sich
 * dieses Mapping.
 */
export function produktFormInput(formData: FormData) {
	return {
		art: formData.get("art"),
		bezeichnung: formData.get("bezeichnung"),
		von_cm: formData.get("von_cm"),
		bis_cm: formData.get("bis_cm"),
	};
}

export type Produkt = z.infer<typeof produktSchema>;
export type ProduktInsert = z.infer<typeof produktInsertSchema>;
