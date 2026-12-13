"use client";

import { ArrowRight, CalendarPlus, Check } from "lucide-react";
import {
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { DatePicker } from "@/components/date-picker";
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
import { Textarea } from "@/components/ui/textarea";
import { toIsoDate } from "@/lib/saison";
import {
	pruefeReservierungFormular,
	reservierungFormInput,
	reservierungInsertSchema,
} from "@/lib/schemas/reservierung";
import type { Tables } from "@/lib/supabase/database.types";
import { pruefeMit } from "../_crud/async-form";
import { useServerForm } from "../_crud/use-server-form";
import { createKundeAction, type KundeFormState } from "../kunden/actions";
import { KundeFelder, type KundeWerte } from "../kunden/kunde-felder";
import { KundenSelect } from "../kunden/kunden-select";
import { useKundenFeldFehler } from "../kunden/use-kunden-feld-fehler";
import {
	createReservierungAction,
	type ReservierungFormState,
	updateReservierungAction,
} from "./actions";

const initialState: ReservierungFormState = {};

const VERSAND_ITEMS = [
	{ value: "abholung", label: "Abholung" },
	{ value: "lieferung", label: "Lieferung" },
];

const STATUS_ITEMS = [
	{ value: "offen", label: "Offen" },
	{ value: "erfuellt", label: "Erfüllt" },
	{ value: "storniert", label: "Storniert" },
];

type ReservierungFormProps = {
	mode: "create" | "edit";
	saisonId: string;
	staende: Array<{ id: string; bezeichnung: string }>;
	kunden: Array<{ id: string; name: string }>;
	/** Nur create: eigenständige Verkäufe (ohne Reservierung) zum Verknüpfen. */
	verkaeufe?: Array<{ id: string; label: string; details?: string }>;
	/** Nur create: Reservierung direkt mit diesem Verkauf verknüpfen. */
	verkaufId?: string;
	/** Fester Stand (z. B. aus dem Verkauf); blendet das Stand-Select aus. */
	standId?: string;
	reservierung?: Tables<"tb_reservierung">;
	onSuccess?: () => void;
	/** Zusätzliche Aktion neben dem Submit-Button (z. B. „Ohne Reservierung"). */
	additionalActions?: ReactNode;
};

export function ReservierungForm({
	mode,
	saisonId,
	staende,
	kunden,
	verkaeufe,
	verkaufId,
	standId,
	reservierung,
	onSuccess,
	additionalActions,
}: ReservierungFormProps) {
	// Eigener Submit asynchron (Dialog schließt sofort); das Inline-Panel
	// „Neuer Kunde" bleibt unten blockierend – seine Auswahl braucht die id
	// aus der Server-Antwort.
	const { state, isPending, formProps } = useServerForm(
		mode === "create" ? createReservierungAction : updateReservierungAction,
		initialState,
		onSuccess,
		mode === "create"
			? {
					// Create prüft kombiniert: Reservierung plus offenes
					// Inline-Kunden-Panel (wie die Server-Action).
					entity: "reservierung",
					art: "create",
					label: "Reservierung",
					pruefen: pruefeReservierungFormular,
				}
			: {
					entity: "reservierung",
					art: "update",
					label: "Reservierung",
					pruefen: pruefeMit(reservierungInsertSchema, reservierungFormInput),
				},
	);
	const [kundeId, setKundeId] = useState(reservierung?.kunde_id ?? "");
	// Datum live validieren: nur der leere Fall; vergangene Tage sperrt der
	// Kalender, der Server prüft sie zusätzlich im Schema.
	const [datum, setDatum] = useState(reservierung?.geplantes_datum ?? "");
	const [datumBeruehrt, setDatumBeruehrt] = useState(false);
	// Eine neue Auswahl überholt die Fehler der letzten Server-Antwort: der
	// gesehene Stand wird gemerkt, erst die nächste Antwort zeigt sie wieder
	// (sonst blitzte der alte Fehler während der laufenden Action auf).
	const [gesehenerStand, setGesehenerStand] = useState(state);
	// Datum, mit dem die laufende Action gestartet wurde: ändert der Nutzer es
	// währenddessen, gehört der zurückkommende Datumsfehler zu einer Auswahl,
	// die es nicht mehr gibt.
	const datumBeimAbsenden = useRef(datum);

	// Nach der ersten Berührung gilt die lokale Leer-Prüfung; Server-Fehler
	// bleiben sonst sichtbar, auch wenn bereits ein Datum gewählt ist.
	const serverDatumFehler =
		state === gesehenerStand || datum !== datumBeimAbsenden.current
			? undefined
			: state.errors?.geplantes_datum?.[0];
	const datumFehler =
		datumBeruehrt && !datum ? "Datum ist erforderlich." : serverDatumFehler;
	// Inline angelegte Kunden sofort anbieten (RSC-Refresh erreicht diesen Dialog nicht).
	const [kundenLokal, setKundenLokal] = useState(kunden);
	const [panelOffen, setPanelOffen] = useState(false);
	// Stand beim Öffnen des Panels: nur Fehler einer späteren Antwort gehören
	// zum Inline-Formular, frühere gelten einem anderen (alten) Kunden.
	const [panelStand, setPanelStand] = useState(state);
	// Inline-Kundenanlage und Reservierungs-Submit schließen sich aus: sonst
	// laufen zwei Server-Actions gleichzeitig und legen den Kunden doppelt an.
	const [kundeWirdAngelegt, setKundeWirdAngelegt] = useState(false);
	const submitGesperrt = isPending || kundeWirdAngelegt;

	/** Beschriftung samt Icon des Absende-Buttons (Dialog und Listen-Seite gleich). */
	const submitInhalt = (
		<>
			{mode === "create" ? <CalendarPlus aria-hidden /> : <Check aria-hidden />}
			{isPending
				? "Speichern…"
				: mode === "create"
					? "Reservierung anlegen"
					: "Änderungen speichern"}
		</>
	);

	// Ein gewählter (oder gerade angelegter) Kunde macht den Fehler der letzten
	// Server-Antwort ungültig – sonst bliebe „Ungültiger Kunde." stehen.
	const kundeFehler =
		panelOffen || kundeId ? undefined : state.errors?.kunde_id?.[0];

	const kundeAngelegt = useCallback((kunde: { id: string; name: string }) => {
		setKundenLokal((alt) => [
			kunde,
			...alt.filter((vorhandener) => vorhandener.id !== kunde.id),
		]);
		setKundeId(kunde.id);
		setPanelOffen(false);
	}, []);

	// Der Server hat den Inline-Kunden schon angelegt, die Reservierung schlug
	// aber fehl: Auswahl übernehmen, statt beim nächsten Klick doppelt anzulegen.
	useEffect(() => {
		if (state.kunde) kundeAngelegt(state.kunde);
	}, [state.kunde, kundeAngelegt]);

	return (
		<form
			{...formProps}
			onSubmit={(event) => {
				datumBeimAbsenden.current = datum;
				formProps.onSubmit(event);
			}}
			className="flex flex-col gap-4"
		>
			<input type="hidden" name="saison_id" value={saisonId} />
			{mode === "edit" && (
				<input type="hidden" name="id" defaultValue={reservierung?.id} />
			)}
			{mode === "create" && verkaufId && (
				<input type="hidden" name="verkauf_id" value={verkaufId} />
			)}
			{panelOffen && <input type="hidden" name="neuer_kunde" value="1" />}

			<div className="grid gap-4 sm:grid-cols-2">
				<Field
					className={panelOffen ? "sm:col-span-2" : undefined}
					data-invalid={!!kundeFehler}
				>
					<FieldLabel htmlFor={`${mode}-reservierung-kunde`}>Kunde</FieldLabel>
					{panelOffen ? (
						// Aufdecken per wachsender Zeile statt per clip-path: die Maske
						// bräuchte volle Höhe und würde die Fläche darunter springen
						// lassen. Hier wächst die Zeile von 0fr auf 1fr, und das
						// clipping-Kind schneidet den Inhalt genau an dieser Kante ab.
						// min-h-0 ist Pflicht: overflow-clip allein setzt die automatische
						// Mindesthöhe des Grid-Items nicht auf 0.
						<div className="animate-aufdecken grid">
							<div className="min-h-0 overflow-clip">
								<NeuerKundeInline
									// Nur Fehler aus einem Submit mit offenem Panel zeigen: ein
									// gewählter Kunde ändert daran nichts (neuer_kunde=1 legt
									// trotzdem neu an), alte Fehler bleiben ausgeblendet.
									serverFehler={state === panelStand ? undefined : state.errors}
									reservierungLaeuft={isPending}
									onPendingChange={setKundeWirdAngelegt}
									onCreated={kundeAngelegt}
									onAbbrechen={() => setPanelOffen(false)}
								/>
							</div>
						</div>
					) : (
						<KundenSelect
							id={`${mode}-reservierung-kunde`}
							kunden={kundenLokal}
							value={kundeId}
							onChange={setKundeId}
							onAnlegen={() => {
								setPanelStand(state);
								setPanelOffen(true);
							}}
							invalid={!!kundeFehler}
						/>
					)}
					<FieldError>{kundeFehler}</FieldError>
				</Field>

				{mode === "create" && verkaeufe?.length ? (
					<Field>
						<FieldLabel htmlFor={`${mode}-reservierung-verkauf`}>
							Verkauf (optional)
						</FieldLabel>
						<Select
							name="verkauf_id"
							items={verkaeufe.map((verkauf) => ({
								value: verkauf.id,
								label: verkauf.label,
							}))}
						>
							<SelectTrigger
								id={`${mode}-reservierung-verkauf`}
								className="w-full"
							>
								<SelectValue placeholder="Ohne Verkauf" />
							</SelectTrigger>
							<SelectContent className="min-w-80 max-w-[calc(100vw-2rem)]">
								{verkaeufe.map((verkauf) => (
									<SelectItem key={verkauf.id} value={verkauf.id}>
										<div className="flex min-w-0 flex-col leading-tight">
											<span className="truncate">{verkauf.label}</span>
											{verkauf.details && (
												<span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
													<ArrowRight aria-hidden className="size-3 shrink-0" />
													{verkauf.details}
												</span>
											)}
										</div>
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</Field>
				) : null}

				{standId ? (
					<input type="hidden" name="stand_id" value={standId} />
				) : (
					<Field data-invalid={!!state.errors?.stand_id}>
						<FieldLabel htmlFor={`${mode}-reservierung-stand`}>
							Stand
						</FieldLabel>
						<Select
							name="stand_id"
							items={staende.map((stand) => ({
								value: stand.id,
								label: stand.bezeichnung,
							}))}
							defaultValue={reservierung?.stand_id}
							required
						>
							<SelectTrigger
								id={`${mode}-reservierung-stand`}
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
				)}

				<Field data-invalid={!!state.errors?.versandart}>
					<FieldLabel htmlFor={`${mode}-reservierung-versand`}>
						Versandart
					</FieldLabel>
					<Select
						name="versandart"
						items={VERSAND_ITEMS}
						defaultValue={reservierung?.versandart ?? "abholung"}
						required
					>
						<SelectTrigger
							id={`${mode}-reservierung-versand`}
							className="w-full"
							aria-invalid={!!state.errors?.versandart}
						>
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{VERSAND_ITEMS.map((item) => (
								<SelectItem key={item.value} value={item.value}>
									{item.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
					<FieldError>{state.errors?.versandart?.[0]}</FieldError>
				</Field>

				<Field data-invalid={!!datumFehler}>
					<FieldLabel htmlFor={`${mode}-reservierung-datum`}>
						Geplantes Datum
					</FieldLabel>
					<DatePicker
						id={`${mode}-reservierung-datum`}
						name="geplantes_datum"
						defaultValue={reservierung?.geplantes_datum}
						invalid={!!datumFehler}
						// Anlegen: vergangene Tage sperren – nach Betriebsdatum, nicht
						// nach Browser-Zeitzone (der Server prüft mit toIsoDate).
						minDatum={mode === "create" ? toIsoDate(new Date()) : undefined}
						onChange={(isoDatum) => {
							setDatum(isoDatum);
							setDatumBeruehrt(true);
							setGesehenerStand(state);
						}}
						onTouched={() => setDatumBeruehrt(true)}
					/>
					<FieldError>{datumFehler}</FieldError>
				</Field>

				<Field data-invalid={!!state.errors?.anzahlungsbetrag}>
					<FieldLabel htmlFor={`${mode}-reservierung-anzahlung`}>
						Anzahlung (€)
					</FieldLabel>
					<NumberField
						id={`${mode}-reservierung-anzahlung`}
						name="anzahlungsbetrag"
						placeholder="optional"
						min={0}
						step={0.01}
						invalid={!!state.errors?.anzahlungsbetrag}
						defaultValue={reservierung?.anzahlungsbetrag ?? undefined}
					/>
					<FieldError>{state.errors?.anzahlungsbetrag?.[0]}</FieldError>
				</Field>

				{mode === "edit" && (
					<Field data-invalid={!!state.errors?.status}>
						<FieldLabel htmlFor={`${mode}-reservierung-status`}>
							Status
						</FieldLabel>
						<Select
							name="status"
							items={STATUS_ITEMS}
							defaultValue={reservierung?.status ?? "offen"}
						>
							<SelectTrigger
								id={`${mode}-reservierung-status`}
								className="w-full"
								aria-invalid={!!state.errors?.status}
							>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{STATUS_ITEMS.map((item) => (
									<SelectItem key={item.value} value={item.value}>
										{item.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						<FieldError>{state.errors?.status?.[0]}</FieldError>
					</Field>
				)}
			</div>

			<Field data-invalid={!!state.errors?.anmerkung}>
				<FieldLabel htmlFor={`${mode}-reservierung-anmerkung`}>
					Anmerkung
				</FieldLabel>
				<Textarea
					id={`${mode}-reservierung-anmerkung`}
					name="anmerkung"
					rows={2}
					placeholder="optional"
					defaultValue={reservierung?.anmerkung ?? ""}
					aria-invalid={!!state.errors?.anmerkung}
				/>
				<FieldError>{state.errors?.anmerkung?.[0]}</FieldError>
			</Field>

			{state.message && (
				<Alert variant="destructive">
					<AlertDescription>{state.message}</AlertDescription>
				</Alert>
			)}

			<div className="flex flex-wrap items-center justify-end gap-2">
				{additionalActions}
				<Button
					type="submit"
					disabled={submitGesperrt}
					className={additionalActions ? "w-full sm:w-52" : undefined}
				>
					{submitInhalt}
				</Button>
			</div>
		</form>
	);
}

const LEERE_KUNDE: KundeWerte = {
	name: "",
	telefon: "",
	plz: "",
	adresse: "",
	ist_firma: false,
};

/**
 * Inline-Kundenanlage im selben Formular (kein verschachteltes <form>, weil
 * ungültiges HTML und der Submit sonst die Reservierung mit absenden würde).
 * Meldet den angelegten Kunden an das Select zurück.
 */
function NeuerKundeInline({
	serverFehler,
	reservierungLaeuft,
	onPendingChange,
	onCreated,
	onAbbrechen,
}: {
	/** Feldfehler aus dem Reservierungs-Submit („Reservierung anlegen"). */
	serverFehler?: Record<string, string[] | undefined>;
	/** Der Reservierungs-Submit läuft gerade. */
	reservierungLaeuft: boolean;
	/** Meldet dem Elternformular, ob die Kundenanlage läuft. */
	onPendingChange: (laeuft: boolean) => void;
	onCreated: (kunde: { id: string; name: string }) => void;
	onAbbrechen: () => void;
}) {
	const { state, isPending, submit } = useServerForm<KundeFormState>(
		createKundeAction,
		{},
		(next) => {
			if (next.kunde) onCreated(next.kunde);
		},
	);
	// Beide Richtungen sperren: während des Anlegens keine Reservierung absenden
	// und während des Reservierungs-Submits keinen zweiten Kunden anlegen.
	const gesperrt = isPending || reservierungLaeuft;
	// Nur beim Ende melden: der Eltern-Render beim Start passiert synchron im
	// Klick, sonst rutscht er in die laufende Action und verschluckt ihr Ergebnis.
	useEffect(() => {
		if (!isPending) onPendingChange(false);
	}, [isPending, onPendingChange]);
	// Beim Abbau (Panel zu) den Sperr-Zustand im Elternformular zurücksetzen.
	useEffect(() => () => onPendingChange(false), [onPendingChange]);
	const [werte, setWerte] = useState<KundeWerte>(LEERE_KUNDE);
	const { fehler, markiereGeaendert } = useKundenFeldFehler(werte, {
		...state.errors,
		...serverFehler,
	});

	function anlegen() {
		if (gesperrt) return;
		onPendingChange(true);
		const daten = new FormData();
		daten.set("name", werte.name);
		daten.set("telefon", werte.telefon);
		daten.set("plz", werte.plz);
		daten.set("adresse", werte.adresse);
		if (werte.ist_firma) daten.set("ist_firma", "on");
		submit(daten);
	}

	return (
		<fieldset
			aria-label="Neuer Kunde"
			onKeyDown={(event) => {
				if (event.key !== "Escape") return;
				// Erst das Inline-Formular schließen – der Dialog bleibt offen.
				event.preventDefault();
				event.stopPropagation();
				onAbbrechen();
			}}
			className="flex flex-col gap-2 rounded-lg border p-3"
		>
			<p className="text-sm font-medium">Neuer Kunde</p>
			<KundeFelder
				idPrefix="neuer-kunde"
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
			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" onClick={onAbbrechen}>
					Abbrechen
				</Button>
				<Button type="button" disabled={gesperrt} onClick={anlegen}>
					{isPending ? "Anlegen…" : "Kunde anlegen"}
				</Button>
			</div>
		</fieldset>
	);
}
