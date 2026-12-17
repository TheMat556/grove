"use client";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { NumberField } from "@/components/ui/number-field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	type Preisempfehlung,
	preisempfehlungFormInput,
	preisempfehlungInsertSchema,
} from "@/lib/schemas/preisempfehlung";
import { formConfig, pruefeMit } from "../_crud/async-form";
import { useServerForm } from "../_crud/use-server-form";
import {
	createPreisempfehlungAction,
	type PreisempfehlungFormState,
	updatePreisempfehlungAction,
} from "./actions";

const initialState: PreisempfehlungFormState = {};

type PreisempfehlungFormProps = {
	mode: "create" | "edit";
	saisonId: string;
	produkte: Array<{ id: string; art: string; bezeichnung: string }>;
	empfehlung?: Preisempfehlung & { version?: number };
	onSuccess?: () => void;
};

/** Formular für eine Preisempfehlung; speichert asynchron (Dialog schließt sofort). */
export function PreisempfehlungForm({
	mode,
	saisonId,
	produkte,
	empfehlung,
	onSuccess,
}: PreisempfehlungFormProps) {
	const { state, isPending, formProps } = useServerForm(
		mode === "create"
			? createPreisempfehlungAction
			: updatePreisempfehlungAction,
		initialState,
		onSuccess,
		formConfig(
			"preisempfehlung",
			mode === "create" ? "create" : "update",
			pruefeMit(preisempfehlungInsertSchema, preisempfehlungFormInput),
		),
		mode === "edit" ? empfehlung?.version : undefined,
	);

	return (
		<form {...formProps} className="flex flex-col gap-4">
			<input type="hidden" name="saison_id" value={saisonId} />
			{mode === "edit" && (
				<input type="hidden" name="id" defaultValue={empfehlung?.id} />
			)}

			<Field data-invalid={!!state.errors?.produkt_id}>
				<FieldLabel htmlFor={`${mode}-empfehlung-produkt`}>Produkt</FieldLabel>
				<Select
					name="produkt_id"
					items={produkte.map((produkt) => ({
						value: produkt.id,
						label: `${produkt.art} ${produkt.bezeichnung}`,
					}))}
					defaultValue={empfehlung?.produkt_id}
					required
				>
					<SelectTrigger
						id={`${mode}-empfehlung-produkt`}
						className="w-full"
						aria-invalid={!!state.errors?.produkt_id}
					>
						<SelectValue placeholder="Bitte wählen…" />
					</SelectTrigger>
					<SelectContent>
						{produkte.map((produkt) => (
							<SelectItem key={produkt.id} value={produkt.id}>
								{produkt.art} {produkt.bezeichnung}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<FieldError>{state.errors?.produkt_id?.[0]}</FieldError>
			</Field>

			<Field data-invalid={!!state.errors?.preis}>
				<FieldLabel htmlFor={`${mode}-empfehlung-preis`}>Preis (€)</FieldLabel>
				<NumberField
					id={`${mode}-empfehlung-preis`}
					name="preis"
					placeholder="z. B. 45,00"
					min={0.01}
					step={0.01}
					invalid={!!state.errors?.preis}
					defaultValue={empfehlung?.preis}
					required
				/>
				<FieldError>{state.errors?.preis?.[0]}</FieldError>
			</Field>

			{state.message && (
				<Alert variant="destructive">
					<AlertDescription>{state.message}</AlertDescription>
				</Alert>
			)}

			<Button type="submit" full="end" disabled={isPending}>
				{isPending
					? "Speichern…"
					: mode === "create"
						? "Preisempfehlung anlegen"
						: "Änderungen speichern"}
			</Button>
		</form>
	);
}
