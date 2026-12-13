"use server";

import {
	createPreisempfehlung,
	deletePreisempfehlung,
	updatePreisempfehlung,
} from "@/lib/data/preisempfehlung";
import {
	preisempfehlungFormInput,
	preisempfehlungInsertSchema,
} from "@/lib/schemas/preisempfehlung";
import {
	createEntityActions,
	type EntityFormState,
} from "../_crud/entity-actions";

export type PreisempfehlungFormState = EntityFormState;

const {
	createAction: createPreisempfehlungAction,
	updateAction: updatePreisempfehlungAction,
	deleteAction: deletePreisempfehlungAction,
} = createEntityActions({
	insertSchema: preisempfehlungInsertSchema,
	mapInput: preisempfehlungFormInput,
	create: createPreisempfehlung,
	update: updatePreisempfehlung,
	remove: deletePreisempfehlung,
	labels: { singular: "Preisempfehlung" },
	revalidatePath: "/protected/preisempfehlungen",
});

export {
	createPreisempfehlungAction,
	deletePreisempfehlungAction,
	updatePreisempfehlungAction,
};
