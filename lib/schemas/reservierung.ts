import { z } from "zod";
import { toIsoDate } from "@/lib/saison";
import { dateSchema, numericSchema, uuidSchema } from "@/lib/schemas/common";
import {
	type KundeInsert,
	kundeFormInput,
	kundeInsertSchema,
} from "@/lib/schemas/kunde";

const statusSchema = z.enum(["offen", "erfuellt", "storniert"]);

export const reservierungSchema = z.object({
	id: uuidSchema,
	saison_id: uuidSchema,
	stand_id: z.uuid("Ungültiger Stand."),
	profil_id: uuidSchema,
	kunde_id: z.uuid("Ungültiger Kunde."),
	versandart: z.enum(["abholung", "lieferung"]),
	geplantes_datum: dateSchema,
	status: statusSchema,
	anzahlungsbetrag: numericSchema.nullable(),
	anmerkung: z.string().nullable(),
	reserviert_am: z.string().datetime(),
});

export const reservierungInsertSchema = reservierungSchema
	.omit({
		id: true,
		reserviert_am: true,
		profil_id: true,
	})
	.extend({
		// profil_id wird serverseitig aus der Session injiziert
		// (createReservierungMitProfil) und ist kein Client-Feld.
		// DB-Default 'offen'; das Bearbeiten-Formular setzt den Status.
		status: statusSchema.optional(),
		// Im Insert optional — beim Anlegen wird kein Anzahlungsbetrag erwartet.
		// DB-Spalte ist nullable, DB-Default ist NULL.
		anzahlungsbetrag: numericSchema.nullable().optional(),
		// Freitext, optional (nullable).
		anmerkung: z.string().nullable().optional(),
	});

/**
 * Anlegen-Schema: das geplante Datum darf nicht in der Vergangenheit liegen
 * (Betriebs-Kalender). Bewusst NICHT im insertSchema, weil createCrud dort ein
 * refinement-freies ZodObject für .partial() beim Update verlangt – beim
 * Bearbeiten bleiben alte Termine erlaubt.
 */
export const reservierungCreateSchema = reservierungInsertSchema.refine(
	(reservierung) => reservierung.geplantes_datum >= toIsoDate(new Date()),
	{
		message: "Geplantes Datum darf nicht in der Vergangenheit liegen.",
		path: ["geplantes_datum"],
	},
);

export type Reservierung = z.infer<typeof reservierungSchema>;
export type ReservierungInsert = z.infer<typeof reservierungInsertSchema>;

/** Platzhalter-Kunde, damit die Reservierung parallel zum neuen Kunden validiert wird. */
export const NEUER_KUNDE_PLATZHALTER = "00000000-0000-4000-8000-000000000000";

/**
 * FormData → Eingabeobjekt für Anlegen und Bearbeiten. `kundeId` überschreibt
 * das Formularfeld (Inline angelegter Kunde beim Reservierungs-Submit).
 * Client und Server-Action teilen sich dieses Mapping.
 */
export function reservierungFormInput(formData: FormData, kundeId?: string) {
	return {
		saison_id: formData.get("saison_id"),
		stand_id: formData.get("stand_id"),
		kunde_id: kundeId ?? formData.get("kunde_id"),
		versandart: formData.get("versandart"),
		geplantes_datum: formData.get("geplantes_datum"),
		// Leeres Feld -> null (DB nullable), nicht 0.
		anzahlungsbetrag: formData.get("anzahlungsbetrag") || null,
		anmerkung: formData.get("anmerkung") || null,
		// Nur das Bearbeiten-Formular sendet einen Status; beim Anlegen gilt der
		// DB-Default 'offen' (undefined fällt durch das optionale Schema).
		status: formData.get("status") || undefined,
	};
}

type ReservierungValidierung =
	| {
			ok: true;
			data: ReservierungInsert;
			kunde?: KundeInsert;
	  }
	| { ok: false; errors: Record<string, string[]> };

/**
 * Validiert das kombinierte Reservierungs-Formular (Reservierung plus
 * optionalem Inline-Panel „Neuer Kunde") einmal für Client und Server.
 */
export function validiereReservierungFormular(
	formData: FormData,
): ReservierungValidierung {
	const neuerKunde = formData.get("neuer_kunde") === "1";

	const kundeParsed = neuerKunde
		? kundeInsertSchema.safeParse(kundeFormInput(formData))
		: null;
	const parsed = reservierungCreateSchema.safeParse(
		reservierungFormInput(
			formData,
			neuerKunde ? NEUER_KUNDE_PLATZHALTER : undefined,
		),
	);

	if (parsed.success && (!kundeParsed || kundeParsed.success)) {
		return { ok: true, data: parsed.data, kunde: kundeParsed?.data };
	}

	const kundeFehler =
		kundeParsed && !kundeParsed.success
			? (kundeParsed.error.flatten().fieldErrors as Record<string, string[]>)
			: undefined;
	const reservierungFehler = !parsed.success
		? (parsed.error.flatten().fieldErrors as Record<string, string[]>)
		: undefined;
	return { ok: false, errors: { ...reservierungFehler, ...kundeFehler } };
}

/** Clientseitige Sofortprüfung: gebündelte Feldfehler oder null. */
export function pruefeReservierungFormular(
	formData: FormData,
): Record<string, string[]> | null {
	const validierung = validiereReservierungFormular(formData);
	return validierung.ok ? null : validierung.errors;
}
