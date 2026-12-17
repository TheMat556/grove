"use client";

import { useState } from "react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	type Kunde,
	kundeFormInput,
	kundeInsertSchema,
} from "@/lib/schemas/kunde";
import { formConfig, pruefeMit } from "../_crud/async-form";
import { useServerForm } from "../_crud/use-server-form";
import {
	createKundeAction,
	type KundeFormState,
	updateKundeAction,
} from "./actions";
import { KundeFelder, type KundeWerte } from "./kunde-felder";
import { useKundenFeldFehler } from "./use-kunden-feld-fehler";

const initialState: KundeFormState = {};

type KundeFormProps = {
	mode: "create" | "edit";
	kunde?: Kunde & { version?: number };
	onSuccess?: () => void;
};

/**
 * Formular für einen Kunden (im Dialog): speichert asynchron – der Dialog
 * schließt sofort, der Erfolg kommt über den Feedback-Dialog. (Das
 * Inline-Panel in reservierung-form nutzt useServerForm direkt, weil seine
 * Auswahl die id aus der Server-Antwort braucht.)
 */
export function KundeForm({ mode, kunde, onSuccess }: KundeFormProps) {
	const { state, isPending, formProps } = useServerForm<KundeFormState>(
		mode === "create" ? createKundeAction : updateKundeAction,
		initialState,
		onSuccess,
		formConfig(
			"kunde",
			mode === "create" ? "create" : "update",
			pruefeMit(kundeInsertSchema, kundeFormInput),
		),
		mode === "edit" ? kunde?.version : undefined,
	);
	const [werte, setWerte] = useState<KundeWerte>({
		name: kunde?.name ?? "",
		telefon: kunde?.telefon ?? "",
		plz: kunde?.plz ?? "",
		adresse: kunde?.adresse ?? "",
		ist_firma: kunde?.ist_firma ?? false,
	});
	const { fehler, markiereGeaendert } = useKundenFeldFehler(
		werte,
		state.errors,
	);

	return (
		<form {...formProps} className="flex flex-col gap-4">
			{mode === "edit" && (
				<input type="hidden" name="id" defaultValue={kunde?.id} />
			)}

			<KundeFelder
				idPrefix={mode}
				werte={werte}
				fehler={fehler}
				onChange={(aenderung) => {
					markiereGeaendert(aenderung);
					setWerte((alt) => ({ ...alt, ...aenderung }));
				}}
			/>

			{state.message && (
				<Alert variant="destructive">
					<AlertDescription>{state.message}</AlertDescription>
				</Alert>
			)}

			<Button type="submit" full="start" disabled={isPending}>
				{isPending
					? "Speichern…"
					: mode === "create"
						? "Kunde anlegen"
						: "Änderungen speichern"}
			</Button>
		</form>
	);
}
