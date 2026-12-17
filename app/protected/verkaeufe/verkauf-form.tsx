"use client";

import { ArrowRight, Plus, Trash2 } from "lucide-react";
import { Fragment, useId, useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberField } from "@/components/ui/number-field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { preisGesamt, pruefeVerkaufFormular } from "@/lib/schemas/verkauf";
import type { Tables } from "@/lib/supabase/database.types";
import { formConfig } from "../_crud/async-form";
import { useServerForm } from "../_crud/use-server-form";
import {
	createVerkaufAction,
	updateVerkaufAction,
	type VerkaufFormState,
} from "./actions";
import { euroFormat } from "./format";

const initialState: VerkaufFormState = {};

type Zeile = {
	key: string;
	produkt_id: string;
	menge: number | null;
	einzelpreis: number | null;
	hoehe_cm: number | null;
	kreuz_montiert: boolean;
};

function neueZeile(): Zeile {
	return {
		key: crypto.randomUUID(),
		produkt_id: "",
		menge: 1,
		einzelpreis: null,
		hoehe_cm: null,
		kreuz_montiert: false,
	};
}

export type VerkaufZumBearbeiten = Tables<"tb_verkauf"> & {
	positionen: Array<
		Pick<
			Tables<"tb_position">,
			"produkt_id" | "menge" | "einzelpreis" | "hoehe_cm" | "kreuz_montiert"
		>
	>;
	/** Verknüpfte Reservierung inkl. Kunde (für den Reservierungsschritt). */
	reservierung?:
		| (Tables<"tb_reservierung"> & { kunde: Tables<"tb_kunde"> | null })
		| null;
};

export type VerkaufProdukt = {
	id: string;
	art: string;
	bezeichnung: string;
	von_cm: number;
	bis_cm: number;
};

const MAX_HOEHEN_VORSCHLAEGE = 50;

/** Volle 10-cm-Schritte innerhalb der Produktgröße. */
function hoehenOptionen(vonCm: number, bisCm: number): number[] {
	const start = Math.ceil(vonCm / 10) * 10;
	if (start <= 0 || start > bisCm) return [];
	const anzahl = Math.floor((bisCm - start) / 10) + 1;
	if (anzahl > MAX_HOEHEN_VORSCHLAEGE) return [];
	return Array.from({ length: anzahl }, (_, index) => start + index * 10);
}

/** Preise in 5-Euro-Schritten, 20 Euro um die Preisempfehlung herum. */
function preisOptionen(referenz: number): number[] {
	const optionen: number[] = [];
	for (let abweichung = -20; abweichung <= 20; abweichung += 5) {
		const preis = Math.round((referenz + abweichung) * 100) / 100;
		if (preis >= 0) optionen.push(preis);
	}
	return optionen;
}

/** Bestehende Positionen als editierbare Zeilen; leere Verkäufe wie neu. */
function zeilenAusVerkauf(verkauf?: VerkaufZumBearbeiten): Zeile[] {
	if (!verkauf || verkauf.positionen.length === 0) return [neueZeile()];

	return verkauf.positionen.map((position) => ({
		key: crypto.randomUUID(),
		produkt_id: position.produkt_id,
		menge: position.menge,
		einzelpreis: position.einzelpreis,
		hoehe_cm: position.hoehe_cm,
		// Bestehende Kreuz-Montage bleibt beim Bearbeiten erhalten.
		kreuz_montiert: position.kreuz_montiert,
	}));
}

/** Felder je Position: [Name in Zeile, Label, min, step]. */
const FELDER = [
	["menge", "Menge", 1, 1],
	["einzelpreis", "Einzelpreis", 0, 0.01],
	["hoehe_cm", "Höhe (cm)", 0, 1],
] as const;

/** Produktname inkl. Preisempfehlung der Saison, falls vorhanden. */
function produktLabel(
	produkt: { id: string; art: string; bezeichnung: string },
	preise: Record<string, number>,
): string {
	const preis = preise[produkt.id];
	return `${produkt.art} ${produkt.bezeichnung}${
		preis === undefined ? "" : ` – ${euroFormat.format(preis)}`
	}`;
}

type VerkaufFormProps = {
	saisonId: string;
	staende: Array<{ id: string; bezeichnung: string }>;
	produkte: VerkaufProdukt[];
	/** Preisempfehlung je produkt_id für die gewählte Saison. */
	preise: Record<string, number>;
	/** Nur im Bearbeiten-Modus: bestehender Verkauf inkl. Positionen. */
	verkauf?: VerkaufZumBearbeiten;
	/** Vorauswahl des Stand-Selects für neue Verkäufe (heutiger Einsatz-Stand). */
	defaultStandId?: string;
	/** Nach dem Speichern weiter zur Reservierung statt den Dialog zu schließen. */
	reservierungAnlegen: boolean;
	onReservierungAnlegenChange: (checked: boolean) => void;
	/** Nach Erfolg: gespeicherter Verkauf für den optionalen Reservierungsschritt. */
	onSuccess?: (state: VerkaufFormState) => void;
};

/** Kopf und Positionen des Verkaufs; Anlegen oder Bearbeiten. */
export function VerkaufForm({
	saisonId,
	staende,
	produkte,
	preise,
	verkauf,
	defaultStandId,
	reservierungAnlegen,
	onReservierungAnlegenChange,
	onSuccess,
}: VerkaufFormProps) {
	const { state, isPending, formProps } = useServerForm(
		verkauf ? updateVerkaufAction : createVerkaufAction,
		initialState,
		(state) => onSuccess?.(state),
		formConfig(
			"verkauf",
			verkauf ? "update" : "create",
			reservierungAnlegen ? undefined : pruefeVerkaufFormular,
		),
	);
	const [zeilen, setZeilen] = useState<Zeile[]>(() =>
		zeilenAusVerkauf(verkauf),
	);
	const reservierungAnlegenId = useId();

	function aendern(key: string, werte: Partial<Zeile>) {
		setZeilen((alt) =>
			alt.map((zeile) => (zeile.key === key ? { ...zeile, ...werte } : zeile)),
		);
	}

	const positionen = zeilen.map((zeile) => ({
		produkt_id: zeile.produkt_id,
		// Leere Eingaben als 0; das Schema meldet sie als Feldfehler.
		menge: zeile.menge ?? 0,
		einzelpreis: zeile.einzelpreis ?? 0,
		kreuz_montiert: zeile.kreuz_montiert,
		hoehe_cm: zeile.hoehe_cm ?? 0,
	}));
	const summe = preisGesamt(positionen);

	return (
		<form {...formProps} className="flex flex-col gap-4">
			<input type="hidden" name="saison_id" value={saisonId} />
			{verkauf && <input type="hidden" name="id" defaultValue={verkauf.id} />}
			<input
				type="hidden"
				name="positionen"
				value={JSON.stringify(positionen)}
			/>

			<Field data-invalid={!!state.errors?.stand_id}>
				<FieldLabel htmlFor="verkauf-stand">Stand</FieldLabel>
				<Select
					name="stand_id"
					items={staende.map((stand) => ({
						value: stand.id,
						label: stand.bezeichnung,
					}))}
					defaultValue={verkauf?.stand_id ?? defaultStandId}
					required
				>
					<SelectTrigger
						id="verkauf-stand"
						className="w-full"
						aria-invalid={!!state.errors?.stand_id}
					>
						<SelectValue placeholder="Bitte wählen…" />
					</SelectTrigger>
					<SelectContent>
						{staende.map((stand) => (
							<SelectItem key={stand.id} value={stand.id}>
								{stand.bezeichnung}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<FieldError>{state.errors?.stand_id?.[0]}</FieldError>
			</Field>

			<Field data-invalid={!!state.errors?.aktion_bz}>
				<FieldLabel htmlFor="verkauf-aktion">Bezeichnung Aktion</FieldLabel>
				<Input
					id="verkauf-aktion"
					name="aktion_bz"
					placeholder="optional"
					defaultValue={verkauf?.aktion_bz ?? ""}
					aria-invalid={!!state.errors?.aktion_bz}
				/>
				<FieldError>{state.errors?.aktion_bz?.[0]}</FieldError>
			</Field>

			<Field data-invalid={!!state.errors?.anmerkung}>
				<FieldLabel htmlFor="verkauf-anmerkung">Anmerkung</FieldLabel>
				<Textarea
					id="verkauf-anmerkung"
					name="anmerkung"
					rows={3}
					placeholder="optional"
					defaultValue={verkauf?.anmerkung ?? ""}
					aria-invalid={!!state.errors?.anmerkung}
				/>
				<FieldError>{state.errors?.anmerkung?.[0]}</FieldError>
			</Field>

			<div className="flex flex-col gap-2 rounded-lg border p-3">
				<div className="flex items-center justify-between">
					<span className="text-sm font-medium">Positionen</span>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => setZeilen((alt) => [...alt, neueZeile()])}
					>
						<Plus />
						Position
					</Button>
				</div>

				{zeilen.map((zeile) => {
					const produkt = produkte.find(
						(option) => option.id === zeile.produkt_id,
					);
					const hoehen = produkt
						? hoehenOptionen(produkt.von_cm, produkt.bis_cm)
						: [];
					const referenzpreis = produkt ? preise[produkt.id] : undefined;
					const preisVorschlaege =
						referenzpreis === undefined ? [] : preisOptionen(referenzpreis);

					return (
						<div
							key={zeile.key}
							className="flex flex-col gap-2 rounded-md border p-2"
						>
							<Field className="gap-1">
								<FieldLabel htmlFor={`produkt-${zeile.key}`}>
									Produkt
								</FieldLabel>
								<Select
									items={produkte.map((produkt) => ({
										value: produkt.id,
										label: produktLabel(produkt, preise),
									}))}
									value={zeile.produkt_id || null}
									required
									onValueChange={(produktId) => {
										if (!produktId) return;
										// Preis folgt dem Produkt: Empfehlung übernehmen bzw. leeren.
										aendern(zeile.key, {
											produkt_id: produktId,
											einzelpreis: preise[produktId] ?? null,
										});
									}}
								>
									<SelectTrigger id={`produkt-${zeile.key}`} className="w-full">
										<SelectValue placeholder="Produkt wählen…" />
									</SelectTrigger>
									<SelectContent>
										{produkte.map((produkt) => (
											<SelectItem key={produkt.id} value={produkt.id}>
												{produktLabel(produkt, preise)}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</Field>

							<div className="flex flex-col gap-2">
								{FELDER.map(([feld, label, min, step]) => (
									<Fragment key={feld}>
										<Field className="gap-1">
											<FieldLabel htmlFor={`${feld}-${zeile.key}`}>
												{label}
											</FieldLabel>
											<NumberField
												id={`${feld}-${zeile.key}`}
												min={min}
												step={step}
												value={zeile[feld]}
												onValueChange={(wert) =>
													aendern(zeile.key, { [feld]: wert } as Partial<Zeile>)
												}
												required
											/>
										</Field>

										{feld === "einzelpreis" && preisVorschlaege.length > 0 && (
											<div className="flex flex-wrap items-center gap-1.5">
												<span className="text-xs text-muted-foreground">
													Preis:
												</span>
												{preisVorschlaege.map((preis) => (
													<Button
														key={preis}
														type="button"
														size="sm"
														variant={
															zeile.einzelpreis === preis
																? "default"
																: "outline"
														}
														aria-pressed={zeile.einzelpreis === preis}
														onClick={() =>
															aendern(zeile.key, { einzelpreis: preis })
														}
													>
														{euroFormat.format(preis)}
													</Button>
												))}
											</div>
										)}

										{feld === "hoehe_cm" && hoehen.length > 0 && (
											<div className="flex flex-wrap items-center gap-1.5">
												<span className="text-xs text-muted-foreground">
													Höhe:
												</span>
												{hoehen.map((hoehe) => (
													<Button
														key={hoehe}
														type="button"
														size="sm"
														variant={
															zeile.hoehe_cm === hoehe ? "default" : "outline"
														}
														aria-pressed={zeile.hoehe_cm === hoehe}
														aria-label={`${hoehe} cm`}
														onClick={() =>
															aendern(zeile.key, { hoehe_cm: hoehe })
														}
													>
														{hoehe}
													</Button>
												))}
											</div>
										)}
									</Fragment>
								))}
							</div>

							<div className="flex justify-end">
								<Button
									type="button"
									variant="destructive"
									size="sm"
									aria-label="Position entfernen"
									disabled={zeilen.length === 1}
									onClick={() =>
										setZeilen((alt) =>
											alt.filter((vorhandene) => vorhandene.key !== zeile.key),
										)
									}
								>
									<Trash2 />
									Position entfernen
								</Button>
							</div>
						</div>
					);
				})}

				<div className="flex items-center justify-between border-t pt-2">
					<FieldError>{state.errors?.positionen?.[0]}</FieldError>
					<p className="ml-auto text-sm">
						Gesamt:{" "}
						<span className="font-semibold">{euroFormat.format(summe)}</span>
					</p>
				</div>
			</div>

			{state.message && (
				<Alert variant="destructive">
					<AlertDescription>{state.message}</AlertDescription>
				</Alert>
			)}

			<div className="flex items-center gap-2">
				<Checkbox
					id={reservierungAnlegenId}
					checked={reservierungAnlegen}
					onCheckedChange={onReservierungAnlegenChange}
					disabled={isPending}
				/>
				<Label htmlFor={reservierungAnlegenId}>Reservierung anlegen</Label>
			</div>

			<Button type="submit" full="end" disabled={isPending}>
				{isPending
					? "Speichern…"
					: reservierungAnlegen
						? "Weiter"
						: "Speichern"}
				{reservierungAnlegen && <ArrowRight className="size-3.5" aria-hidden />}
			</Button>
		</form>
	);
}
