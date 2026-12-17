"use server";

import { updateEinstellungenAction } from "../einstellungen/actions";
import { createKundeAction, updateKundeAction } from "../kunden/actions";
import {
	createPreisempfehlungAction,
	updatePreisempfehlungAction,
} from "../preisempfehlungen/actions";
import { createProduktAction, updateProduktAction } from "../produkte/actions";
import { createProfilAction, updateProfilAction } from "../profile/actions";
import {
	createReservierungAction,
	updateReservierungAction,
} from "../reservierungen/actions";
import { createSaisonAction, updateSaisonAction } from "../saisons/actions";
import { createStandAction, updateStandAction } from "../staende/actions";
import { createVerkaufAction, updateVerkaufAction } from "../verkaeufe/actions";
import type { AnfrageArt } from "./anfrage-journal";
import type { EntityName } from "./async-form";
import type { EntityFormState, FormAktion } from "./entity-actions";

/**
 * Registry der wiederholbaren Formular-Actions: Entity-Name (wie im lokalen
 * Journal) → create/update. Löschen läuft über sichtbare Listen-Formulare und
 * wird nicht journaliert.
 */
const AKTIONEN: Record<EntityName, Partial<Record<AnfrageArt, FormAktion>>> = {
	kunde: { create: createKundeAction, update: updateKundeAction },
	produkt: { create: createProduktAction, update: updateProduktAction },
	stand: { create: createStandAction, update: updateStandAction },
	saison: { create: createSaisonAction, update: updateSaisonAction },
	preisempfehlung: {
		create: createPreisempfehlungAction,
		update: updatePreisempfehlungAction,
	},
	profil: { create: createProfilAction, update: updateProfilAction },
	einstellungen: { update: updateEinstellungenAction },
	reservierung: {
		create: createReservierungAction,
		update: updateReservierungAction,
	},
	verkauf: { create: createVerkaufAction, update: updateVerkaufAction },
};

function istEntity(entity: string): entity is EntityName {
	return Object.hasOwn(AKTIONEN, entity);
}

/**
 * Wiederholt einen journaisten Formular-Request nach einem App-(Re)Start.
 * Die aufgerufene Action validiert selbst. Der $schluessel und die erwartete
 * Version stecken in den journaisten Feldern: Hat der Server den Write bereits
 * ausgeführt (die Antwort ging z. B. beim Schließen der PWA verloren), findet
 * die Action den Datensatz über den Schlüssel und kehrt als Erfolg zurück,
 * ohne zu duplizieren. Eine inzwischen veraltete Version wird abgelehnt.
 */
export async function wiederholeAnfrageAction(eintrag: {
	entity: string;
	art: "create" | "update";
	felder: Record<string, string>;
}): Promise<EntityFormState> {
	const aktion = istEntity(eintrag.entity)
		? AKTIONEN[eintrag.entity][eintrag.art]
		: undefined;
	if (!aktion) {
		return { message: "Anfrage konnte nicht wiederholt werden." };
	}

	const formData = new FormData();
	for (const [name, wert] of Object.entries(eintrag.felder)) {
		formData.append(name, wert);
	}

	return aktion({}, formData);
}
