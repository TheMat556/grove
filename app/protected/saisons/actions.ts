"use server";

import { createSaison, updateSaison } from "@/lib/data/saison";
import {
	saisonCreateSchema,
	saisonFormInput,
	saisonInsertSchema,
	saisonUpdateSchema,
} from "@/lib/schemas/saison";
import {
	createEntityActions,
	type EntityFormState,
} from "../_crud/entity-actions";

export type SaisonFormState = EntityFormState;

const { createAction: createSaisonAction, updateAction: updateSaisonAction } =
	createEntityActions({
		insertSchema: saisonInsertSchema,
		createSchema: saisonCreateSchema,
		updateSchema: saisonUpdateSchema,
		mapInput: saisonFormInput,
		create: createSaison,
		update: updateSaison,
		labels: { singular: "Saison" },
		revalidatePath: "/protected/saisons",
	});

export { createSaisonAction, updateSaisonAction };
