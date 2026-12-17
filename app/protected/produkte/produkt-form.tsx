"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NumberField } from "@/components/ui/number-field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	PRODUKT_ARTEN,
	produktCreateSchema,
	produktFormInput,
} from "@/lib/schemas/produkt";
import { formConfig, pruefeMit } from "../_crud/async-form";
import { useServerForm } from "../_crud/use-server-form";
import {
	createProduktAction,
	type ProduktFormState,
	updateProduktAction,
} from "./actions";

const initialState: ProduktFormState = {};

const ART_OPTIONEN = PRODUKT_ARTEN.map((art) => ({ value: art, label: art }));

export type ProduktFormValues = {
	id: string;
	art: string;
	bezeichnung: string;
	von_cm: number;
	bis_cm: number;
};

type ProduktFormProps = {
	mode: "create" | "edit";
	produkt?: ProduktFormValues & { version?: number };
	onSuccess?: () => void;
};

/** Formular für ein Produkt; speichert asynchron (Dialog schließt sofort). */
export function ProduktForm({ mode, produkt, onSuccess }: ProduktFormProps) {
	const { state, isPending, formProps } = useServerForm(
		mode === "create" ? createProduktAction : updateProduktAction,
		initialState,
		onSuccess,
		formConfig(
			"produkt",
			mode === "create" ? "create" : "update",
			pruefeMit(produktCreateSchema, produktFormInput),
		),
		mode === "edit" ? produkt?.version : undefined,
	);

	return (
		<form {...formProps} className="flex flex-col gap-4">
			{mode === "edit" && (
				<input type="hidden" name="id" defaultValue={produkt?.id} />
			)}

			<Field data-invalid={!!state.errors?.art}>
				<FieldLabel htmlFor={`${mode}-art`}>Art</FieldLabel>
				<Select
					name="art"
					items={ART_OPTIONEN}
					defaultValue={produkt?.art}
					required
				>
					<SelectTrigger
						id={`${mode}-art`}
						className="w-full"
						aria-invalid={!!state.errors?.art}
					>
						<SelectValue placeholder="Bitte wählen…" />
					</SelectTrigger>
					<SelectContent>
						{ART_OPTIONEN.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<FieldError>{state.errors?.art?.[0]}</FieldError>
			</Field>

			<Field data-invalid={!!state.errors?.bezeichnung}>
				<FieldLabel htmlFor={`${mode}-bezeichnung`}>Bezeichnung</FieldLabel>
				<Input
					id={`${mode}-bezeichnung`}
					name="bezeichnung"
					placeholder="z. B. Nordmanntanne"
					defaultValue={produkt?.bezeichnung}
					aria-invalid={!!state.errors?.bezeichnung}
				/>
				<FieldError>{state.errors?.bezeichnung?.[0]}</FieldError>
			</Field>

			<Field data-invalid={!!state.errors?.von_cm}>
				<FieldLabel htmlFor={`${mode}-von_cm`}>Größe von (cm)</FieldLabel>
				<NumberField
					id={`${mode}-von_cm`}
					name="von_cm"
					min={1}
					required
					placeholder="100"
					defaultValue={produkt?.von_cm}
					invalid={!!state.errors?.von_cm}
				/>
				<FieldError>{state.errors?.von_cm?.[0]}</FieldError>
			</Field>

			<Field data-invalid={!!state.errors?.bis_cm}>
				<FieldLabel htmlFor={`${mode}-bis_cm`}>Größe bis (cm)</FieldLabel>
				<NumberField
					id={`${mode}-bis_cm`}
					name="bis_cm"
					min={1}
					required
					placeholder="200"
					defaultValue={produkt?.bis_cm}
					invalid={!!state.errors?.bis_cm}
				/>
				<FieldError>{state.errors?.bis_cm?.[0]}</FieldError>
			</Field>

			{state.message && (
				<Alert variant="destructive">
					<AlertDescription>{state.message}</AlertDescription>
				</Alert>
			)}

			<Button type="submit" full="start" disabled={isPending}>
				{isPending
					? "Speichern…"
					: mode === "create"
						? "Produkt anlegen"
						: "Änderungen speichern"}
			</Button>
		</form>
	);
}
