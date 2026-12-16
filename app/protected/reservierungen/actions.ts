"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mitAnfrage } from "@/lib/data/anfrage-journal";
import { createKunde } from "@/lib/data/kunde";
import {
	createReservierungMitProfil,
	createReservierungMitVerkauf,
	deleteReservierung,
	updateReservierung,
} from "@/lib/data/reservierung";
import { assertDarfAendern } from "@/lib/data/session";
import { uuidSchema } from "@/lib/schemas/common";
import {
	reservierungFormInput,
	reservierungInsertSchema,
	validiereReservierungFormular,
} from "@/lib/schemas/reservierung";
import {
	createEntityActions,
	type EntityFormState,
} from "../_crud/entity-actions";

export type ReservierungFormState = EntityFormState & {
	/** Inline angelegter Kunde, falls die Reservierung danach scheitert. */
	kunde?: { id: string; name: string };
};

/**
 * Legt eine Reservierung an. Optional mit verkauf_id: Dann wird sie in derselben
 * DB-Transaktion mit dem Verkauf verknüpft (tb_verkauf.reservierung_id) – für das
 * Anlegen aus dem Verkaufsdialog heraus; ohne verkauf_id bleibt sie eigenständig.
 * Ein bereits verknüpfter Verkauf wird nicht überschrieben, sondern gemeldet.
 */
async function createReservierungAction(
	_prevState: ReservierungFormState,
	formData: FormData,
): Promise<ReservierungFormState> {
	// Der Replay-Schutz in mitAnfrage greift vor der Validierung: Ist diese
	// Reservierung bereits angelegt, ist sie Erfolg – auch wenn das geplante
	// Datum inzwischen in der Vergangenheit liegt.
	const verkaufId = uuidSchema.safeParse(formData.get("verkauf_id"));
	const antwort = await mitAnfrage(formData, async () => {
		// Inline-Panel „Neuer Kunde": ein Klick auf „Reservierung anlegen" legt den
		// Kunden mit an, statt erst „Kunde anlegen" zu verlangen.
		const validierung = validiereReservierungFormular(formData);
		if (!validierung.ok) return { errors: validierung.errors };

		let neuerKundeDatensatz: { id: string; name: string } | undefined;
		if (validierung.kunde) {
			try {
				neuerKundeDatensatz = await createKunde(validierung.kunde);
			} catch (e) {
				return {
					message:
						e instanceof Error
							? e.message
							: "Kunde konnte nicht angelegt werden.",
				};
			}
		}

		const daten = neuerKundeDatensatz
			? { ...validierung.data, kunde_id: neuerKundeDatensatz.id }
			: validierung.data;

		try {
			await assertDarfAendern();
			if (verkaufId.success) {
				await createReservierungMitVerkauf(daten, verkaufId.data);
			} else {
				await createReservierungMitProfil(daten);
			}
		} catch (e) {
			return {
				message:
					e instanceof Error
						? e.message
						: "Reservierung konnte nicht angelegt werden.",
				// Kunde ist bereits angelegt: Auswahl im Formular nachziehen, damit ein
				// zweiter Klick keinen doppelten Kunden erzeugt.
				kunde: neuerKundeDatensatz,
			};
		}

		return { success: true };
	});
	if ("success" in antwort) {
		revalidatePath("/protected/reservierungen");
		if (verkaufId.success) revalidatePath("/protected/verkaeufe");
	}
	return antwort;
}

const {
	updateAction: updateReservierungAction,
	deleteAction: deleteReservierungAction,
} = createEntityActions({
	insertSchema: reservierungInsertSchema,
	mapInput: reservierungFormInput,
	update: updateReservierung,
	remove: deleteReservierung,
	labels: { singular: "Reservierung" },
	revalidatePath: "/protected/reservierungen",
	// Löschen scheitert, wenn ein Verkauf auf die Reservierung verweist -> Banner.
	removeErrorPath: "/protected/reservierungen",
});

/** Status, den die Listen-Buttons setzen dürfen (Storno läuft über den Dialog). */
const listenStatusSchema = z.enum(["offen", "erfuellt"]);

/**
 * Setzt den Status einer Reservierung aus einer Liste heraus: Erledigt-Button im
 * Dashboard, Status-Toggle in Reservierungen und Verkäufe. Der Zielstatus kommt
 * aus dem serverseitig gerenderten Formular, nicht aus Client-State.
 */
async function setzeReservierungStatusAction(
	formData: FormData,
): Promise<void> {
	const id = uuidSchema.safeParse(formData.get("id"));
	const status = listenStatusSchema.safeParse(formData.get("status"));
	if (!id.success || !status.success) return;

	await assertDarfAendern();
	await updateReservierung(id.data, { status: status.data });

	revalidatePath("/protected");
	revalidatePath("/protected/reservierungen");
	revalidatePath("/protected/verkaeufe");
}

export {
	createReservierungAction,
	deleteReservierungAction,
	setzeReservierungStatusAction,
	updateReservierungAction,
};
