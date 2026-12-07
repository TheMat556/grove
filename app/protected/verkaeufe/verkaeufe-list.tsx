import { ArrowRight, Eye, Pencil } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import { ListeLeer } from "@/components/liste-leer";
import { ListenFilter } from "@/components/listen-filter";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	getVerkaeufeMitDetails,
	type VerkaufMitDetails,
} from "@/lib/data/verkauf";
import {
	type FilterDefinition,
	filtereZeilen,
	filterOptionen,
	leseFilter,
	paramWert,
	restlicheParams,
	SUCH_PARAM,
	type SuchParams,
} from "@/lib/filter";
import { formatIsoDatum } from "@/lib/saison";
import { ConfirmDeleteForm } from "../_crud/confirm-delete-form";
import { ReservierungStatusToggle } from "../reservierungen/status-toggle";
import { deleteVerkaufAction } from "./actions";
import {
	datumFormat,
	euroFormat,
	offenerBetrag,
	StatusBadge,
	versandLabel,
} from "./format";
import { VerkaufDialog } from "./verkauf-dialog";
import { VerkaufUebersichtDialog } from "./verkauf-uebersicht-dialog";

export const VERKAEUFE_FILTER_KEYS = ["stand", "reservierung"] as const;

const RESERVIERUNG_LABELS: Record<string, string> = {
	offen: "Offen",
	erfuellt: "Erfüllt",
	storniert: "Storniert",
	ohne: "Ohne Reservierung",
};

type FilterEingabe = { q?: string; filter: Record<string, string[]> };

function artikelText(positionen: VerkaufMitDetails["positionen"]) {
	return (
		positionen
			.map((p) =>
				`${p.menge} × ${p.produkt?.art ?? "?"} ${p.produkt?.bezeichnung ?? ""}`.trim(),
			)
			.join(", ") || "–"
	);
}

const reservierungsStatus = (verkauf: VerkaufMitDetails) =>
	verkauf.reservierung?.status ?? "ohne";

function filtereVerkaeufe(
	verkaeufe: VerkaufMitDetails[],
	{ q, filter }: FilterEingabe,
) {
	return {
		treffer: filtereZeilen(
			verkaeufe,
			{ q, filter },
			{
				suche: (verkauf) => [
					artikelText(verkauf.positionen),
					verkauf.stand?.bezeichnung,
					verkauf.verkaeufer?.name,
					verkauf.reservierung?.kunde?.name,
					verkauf.anmerkung,
					verkauf.aktion_bz,
				],
				filter: {
					stand: (verkauf) => verkauf.stand?.bezeichnung,
					reservierung: reservierungsStatus,
				},
			},
		),
		definitionen: [
			{
				key: "stand",
				label: "Stand",
				optionen: filterOptionen(
					verkaeufe,
					(verkauf) => verkauf.stand?.bezeichnung,
				),
			},
			{
				key: "reservierung",
				label: "Reservierung",
				optionen: filterOptionen(
					verkaeufe,
					reservierungsStatus,
					RESERVIERUNG_LABELS,
				),
			},
		] satisfies FilterDefinition[],
	};
}

async function ladeVerkaeufe(
	saisonId: string,
	searchParams: Promise<SuchParams>,
) {
	const [verkaeufe, params] = await Promise.all([
		getVerkaeufeMitDetails(saisonId),
		searchParams,
	]);
	return {
		verkaeufe,
		params,
		q: paramWert(params[SUCH_PARAM]) ?? "",
		aktiv: leseFilter(params, VERKAEUFE_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function VerkaeufeFilter({
	saisonId,
	searchParams,
}: {
	saisonId: string;
	searchParams: Promise<SuchParams>;
}) {
	const { verkaeufe, params, q, aktiv } = await ladeVerkaeufe(
		saisonId,
		searchParams,
	);
	if (verkaeufe.length === 0) return null;

	const { treffer, definitionen } = filtereVerkaeufe(verkaeufe, {
		q,
		filter: aktiv,
	});

	return (
		<ListenFilter
			q={q}
			platzhalter="Verkäufe durchsuchen…"
			definitionen={definitionen}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={verkaeufe.length}
			weitereParams={restlicheParams(params, [
				SUCH_PARAM,
				...VERKAEUFE_FILTER_KEYS,
			])}
		/>
	);
}

type VerkaeufeListProps = {
	saisonId: string;
	staende: Array<{ id: string; bezeichnung: string }>;
	produkte: Array<{ id: string; art: string; bezeichnung: string }>;
	preise: Record<string, number>;
	kunden: Array<{ id: string; name: string }>;
	searchParams: Promise<SuchParams>;
};

/** Verkäufe der gewählten Saison als Tabelle. */
export async function VerkaeufeList({
	saisonId,
	staende,
	produkte,
	preise,
	kunden,
	searchParams,
}: VerkaeufeListProps) {
	const { verkaeufe, q, aktiv } = await ladeVerkaeufe(saisonId, searchParams);

	if (verkaeufe.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Verkäufe in dieser Saison.
			</p>
		);
	}

	const { treffer } = filtereVerkaeufe(verkaeufe, { q, filter: aktiv });

	if (treffer.length === 0) {
		return (
			<ListeLeer>Keine Verkäufe für Suche oder Filter gefunden.</ListeLeer>
		);
	}

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Datum</TableHead>
						<TableHead>Stand</TableHead>
						<TableHead>Artikel</TableHead>
						<TableHead className="text-right">Preis</TableHead>
						<TableHead className="text-right">Aktion</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{treffer.map((verkauf) => {
						const reservierung = verkauf.reservierung;
						const teile: ReactNode[] = [];
						if (reservierung) {
							teile.push(
								<span key="kunde">{reservierung.kunde?.name ?? "–"}</span>,
								<span key="versand">
									{versandLabel(reservierung.versandart)}
								</span>,
								<span key="datum">
									{formatIsoDatum(reservierung.geplantes_datum)}
								</span>,
								<StatusBadge key="status" status={reservierung.status} />,
							);
							if (reservierung.anzahlungsbetrag !== null) {
								teile.push(
									<span key="anzahlung">
										Anzahlung {euroFormat.format(reservierung.anzahlungsbetrag)}
									</span>,
								);
							}
							teile.push(
								<span key="offen" className="font-medium text-foreground">
									Offen{" "}
									{euroFormat.format(
										offenerBetrag(
											verkauf.preis_gesamt,
											reservierung.anzahlungsbetrag,
										),
									)}
								</span>,
							);
						}

						return (
							<Fragment key={verkauf.id}>
								<TableRow
									className={verkauf.reservierung ? "border-b-0" : undefined}
								>
									<TableCell className="whitespace-nowrap">
										{datumFormat.format(new Date(verkauf.verkauft_am))}
									</TableCell>
									<TableCell>{verkauf.stand?.bezeichnung ?? "–"}</TableCell>
									<TableCell className="max-w-64 truncate">
										{artikelText(verkauf.positionen)}
									</TableCell>
									<TableCell className="text-right whitespace-nowrap">
										{euroFormat.format(verkauf.preis_gesamt)}
									</TableCell>
									<TableCell>
										<div className="flex justify-end gap-2">
											<VerkaufUebersichtDialog
												verkauf={verkauf}
												trigger={
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label="Verkauf ansehen"
													>
														<Eye />
													</Button>
												}
											/>
											<VerkaufDialog
												saisonId={saisonId}
												staende={staende}
												produkte={produkte}
												preise={preise}
												kunden={kunden}
												verkauf={verkauf}
												trigger={
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label="Verkauf bearbeiten"
													>
														<Pencil />
													</Button>
												}
											/>
											<ConfirmDeleteForm
												action={deleteVerkaufAction}
												id={verkauf.id}
												entity="Verkauf"
											/>
										</div>
									</TableCell>
								</TableRow>

								{reservierung && (
									<TableRow>
										<TableCell colSpan={5} className="py-1.5">
											<div className="flex flex-wrap items-center gap-x-2 gap-y-1 pl-2 text-xs text-muted-foreground">
												<ArrowRight aria-hidden className="size-4 shrink-0" />
												<span className="font-medium text-foreground">
													Reservierung:
												</span>
												{teile.map((teil, index) => (
													// biome-ignore lint/suspicious/noArrayIndexKey: feste Anzeigereihenfolge einer Reservierung, keine Umsortierung
													<Fragment key={index}>
														{index > 0 && <span aria-hidden>·</span>}
														{teil}
													</Fragment>
												))}
												<ReservierungStatusToggle
													id={reservierung.id}
													status={reservierung.status}
													size="icon-xs"
												/>
											</div>
										</TableCell>
									</TableRow>
								)}
							</Fragment>
						);
					})}
				</TableBody>
			</Table>
		</div>
	);
}
