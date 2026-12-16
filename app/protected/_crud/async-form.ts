import type { ZodType } from "zod";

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

type FormMeta = {
	/** Registry-Schlüssel für die Wiederholung nach App-Neustart (wiederholen.ts). */
	entity: EntityName;
	art: "create" | "update";
	/** Anzeigename für die Erfolgsmeldung, z. B. "Kunde". */
	label: string;
};

/** Konfiguration für blockierendes Speichern mit Journal-Schutz. */
export type JournalFormConfig = FormMeta;

/**
 * Konfiguration des asynchronen Speicherns: Der Dialog schließt sofort nach
 * dem Klick (natives Gefühl ohne blockierendes „Speichern…"), die Eingabe
 * wird vorher clientseitig geprüft, im Hintergrund gespeichert, journaliert
 * (Replay nach App-Neustart) und vom Speicher-Manager per Erfolgs-Dialog
 * bestätigt. Server-Action und Replay-Registry kennen sich über `entity`/`art`.
 */
export type AsyncFormConfig = FormMeta & {
	/**
	 * Client-seitige Prüfung gegen dasselbe Zod-Schema wie die Server-Action.
	 * Liefert Feldfehler -> das Formular bleibt offen und zeigt sie sofort;
	 * null -> gültige Eingabe, es wird asynchron gespeichert.
	 */
	pruefen: (formData: FormData) => Record<string, string[]> | null;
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

/** Baut die Async-Konfiguration samt Label aus einem Entity-Schlüssel. */
export function asyncFormConfig(
	entity: EntityName,
	art: "create" | "update",
	pruefen: AsyncFormConfig["pruefen"],
): AsyncFormConfig {
	return { entity, art, label: ENTITY_LABEL[entity], pruefen };
}

/** Baut die Journal-Konfiguration für blockierendes Speichern. */
export function journalFormConfig(
	entity: EntityName,
	art: "create" | "update",
): JournalFormConfig {
	return { entity, art, label: ENTITY_LABEL[entity] };
}
