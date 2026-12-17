import type { ZodType } from "zod";
import type { AnfrageArt } from "./anfrage-journal";

/** Einmalige Quelle für Entity-Schlüssel (Replay-Registry) und Anzeigenamen. */
export const ENTITY_LABEL = {
	kunde: "Kunde",
	produkt: "Produkt",
	stand: "Stand",
	saison: "Saison",
	preisempfehlung: "Preisempfehlung",
	profil: "Profil",
	einstellungen: "Einstellungen",
	reservierung: "Reservierung",
	verkauf: "Verkauf",
} as const;

export type EntityName = keyof typeof ENTITY_LABEL;

/** Konfiguration für blockierendes oder asynchrones Speichern mit Journal. */
export type FormConfig = {
	/** Registry-Schlüssel für die Wiederholung nach App-Neustart (wiederholen.ts). */
	entity: EntityName;
	art: AnfrageArt;
	/**
	 * Client-seitige Prüfung gegen dasselbe Zod-Schema wie die Server-Action.
	 * Ohne sie wird blockierend gespeichert; sonst schließt der Dialog sofort
	 * und Feldfehler bleiben direkt im Formular.
	 */
	pruefen?: (formData: FormData) => Record<string, string[]> | null;
};

/**
 * Baut die client-seitige Formularprüfung aus demselben Schema und Mapping,
 * das auch die Server-Action nutzt. Liefert die Feldfehler (sofort im Dialog
 * angezeigt, ohne Server-Rundreise) oder null bei gültiger Eingabe. Schema und
 * Mapper müssen dieselben sein wie in der Server-Action (create-/updateSchema
 * wie in entity-actions.ts).
 */
export function pruefeMit(
	schema: ZodType,
	mapper: (formData: FormData) => unknown,
) {
	return (formData: FormData): Record<string, string[]> | null => {
		const parsed = schema.safeParse(mapper(formData));
		if (parsed.success) return null;
		return parsed.error.flatten().fieldErrors as Record<string, string[]>;
	};
}

/** Baut die Formular-Konfiguration aus einem Entity-Schlüssel. */
export function formConfig(
	entity: EntityName,
	art: AnfrageArt,
	pruefen?: FormConfig["pruefen"],
): FormConfig {
	return { entity, art, pruefen };
}
