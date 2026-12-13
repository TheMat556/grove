"use server";

import {
	createProdukt,
	deleteProdukt,
	updateProdukt,
} from "@/lib/data/produkt";
import {
	produktCreateSchema,
	produktFormInput,
	produktInsertSchema,
	produktUpdateSchema,
} from "@/lib/schemas/produkt";
import {
	createEntityActions,
	type EntityFormState,
} from "../_crud/entity-actions";

export type ProduktFormState = EntityFormState;

const {
	createAction: createProduktAction,
	updateAction: updateProduktAction,
	deleteAction: deleteProduktAction,
} = createEntityActions({
	insertSchema: produktInsertSchema,
	createSchema: produktCreateSchema,
	updateSchema: produktUpdateSchema,
	mapInput: produktFormInput,
	create: createProdukt,
	update: updateProdukt,
	remove: deleteProdukt,
	labels: { singular: "Produkt" },
	revalidatePath: "/protected/produkte",
	// Fehler bei Produkt-Löschen (z. B. FK durch Positionen) als Banner auf der Liste.
	removeErrorPath: "/protected/produkte",
});

export { createProduktAction, deleteProduktAction, updateProduktAction };
