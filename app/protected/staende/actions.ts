"use server";

import {
	createStandMitStandort,
	deleteStandMitStandort,
	updateStandMitStandort,
} from "@/lib/data/stand";
import {
	standMitStandortFormInput,
	standMitStandortSchema,
} from "@/lib/schemas/stand";
import {
	createEntityActions,
	type EntityFormState,
} from "../_crud/entity-actions";

export type StandFormState = EntityFormState;

const {
	createAction: createStandAction,
	updateAction: updateStandAction,
	deleteAction: deleteStandAction,
} = createEntityActions({
	insertSchema: standMitStandortSchema,
	mapInput: standMitStandortFormInput,
	create: createStandMitStandort,
	update: updateStandMitStandort,
	remove: deleteStandMitStandort,
	labels: { singular: "Stand" },
	revalidatePath: "/protected/staende",
});

export { createStandAction, deleteStandAction, updateStandAction };
