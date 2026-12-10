import { Eye, Pencil } from "lucide-react";
import { ListeLeer } from "@/components/liste-leer";
import { ListenFilter } from "@/components/listen-filter";
import { TabellenFuss } from "@/components/tabellen-fuss";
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
	getReservierungenMitDetails,
	type ReservierungMitDetails,
} from "@/lib/data/reservierung";
import { darfBearbeiten } from "@/lib/data/session";
import {
	type FilterDefinition,
	type FilterEingabe,
	filtereZeilen,
	filterOptionen,
	leseSuchZustand,
	type SuchParams,
	schneideSeite,
} from "@/lib/filter";
import { formatIsoDatum } from "@/lib/saison";
import { ConfirmDeleteForm } from "../_crud/confirm-delete-form";
import { nurAbSm, ZeilenDetails } from "../_crud/zeilen-details";
import {
	euroFormat,
	RESERVIERUNGS_STATUS_LABELS,
	StatusBadge,
	versandLabel,
} from "../verkaeufe/format";
import { deleteReservierungAction } from "./actions";
import { ReservierungDialog } from "./reservierung-dialog";
import { ReservierungUebersichtDialog } from "./reservierung-uebersicht-dialog";
import { ReservierungStatusToggle } from "./status-toggle";

const RESERVIERUNGEN_FILTER_KEYS = ["status", "stand"] as const;

function filtereReservierungen(
	reservierungen: ReservierungMitDetails[],
	{ q, filter }: FilterEingabe,
) {
	return {
		treffer: filtereZeilen(
			reservierungen,
			{ q, filter },
			{
				suche: (reservierung) => [
					reservierung.kunde?.name,
					reservierung.stand?.bezeichnung,
					reservierung.anmerkung,
					versandLabel(reservierung.versandart),
					RESERVIERUNGS_STATUS_LABELS[reservierung.status],
				],
				filter: {
					status: (reservierung) => reservierung.status,
					stand: (reservierung) => reservierung.stand?.bezeichnung,
				},
			},
		),
		definitionen: [
			{
				key: "status",
				label: "Status",
				optionen: filterOptionen(
					reservierungen,
					(reservierung) => reservierung.status,
					RESERVIERUNGS_STATUS_LABELS,
				),
			},
			{
				key: "stand",
				label: "Stand",
				optionen: filterOptionen(
					reservierungen,
					(reservierung) => reservierung.stand?.bezeichnung,
				),
			},
		] satisfies FilterDefinition[],
	};
}

async function ladeReservierungen(
	saisonId: string,
	searchParams: Promise<SuchParams>,
) {
	const [reservierungen, params] = await Promise.all([
		getReservierungenMitDetails(saisonId),
		searchParams,
	]);
	return {
		reservierungen,
		...leseSuchZustand(params, RESERVIERUNGEN_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function ReservierungenFilter({
	saisonId,
	searchParams,
}: {
	saisonId: string;
	searchParams: Promise<SuchParams>;
}) {
	const { reservierungen, q, aktiv, weitere } = await ladeReservierungen(
		saisonId,
		searchParams,
	);
	if (reservierungen.length === 0) return null;

	const { treffer, definitionen } = filtereReservierungen(reservierungen, {
		q,
		filter: aktiv,
	});

	return (
		<ListenFilter
			q={q}
			platzhalter="Reservierungen durchsuchen…"
			definitionen={definitionen}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={reservierungen.length}
			weitereParams={weitere}
		/>
	);
}

type ReservierungenListProps = {
	saisonId: string;
	staende: Array<{ id: string; bezeichnung: string }>;
	kunden: Array<{ id: string; name: string }>;
	searchParams: Promise<SuchParams>;
};

/** Reservierungen der gewählten Saison als Tabelle. */
export async function ReservierungenList({
	saisonId,
	staende,
	kunden,
	searchParams,
}: ReservierungenListProps) {
	const { reservierungen, q, aktiv, seite, proSeite } =
		await ladeReservierungen(saisonId, searchParams);

	if (reservierungen.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Reservierungen in dieser Saison.
			</p>
		);
	}

	const { treffer } = filtereReservierungen(reservierungen, {
		q,
		filter: aktiv,
	});

	const kannBearbeiten = await darfBearbeiten();
	if (treffer.length === 0) {
		return (
			<ListeLeer>
				Keine Reservierungen für Suche oder Filter gefunden.
			</ListeLeer>
		);
	}

	const ausschnitt = schneideSeite(treffer, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Datum</TableHead>
						<TableHead className={nurAbSm}>Kunde</TableHead>
						<TableHead className={nurAbSm}>Stand</TableHead>
						<TableHead className={nurAbSm}>Versand</TableHead>
						<TableHead className={`${nurAbSm} text-right`}>Anzahlung</TableHead>
						<TableHead className={nurAbSm}>Anmerkung</TableHead>
						<TableHead className={nurAbSm}>Status</TableHead>
						<TableHead className="text-right">Aktion</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((reservierung) => (
						<TableRow key={reservierung.id}>
							<TableCell className="whitespace-nowrap">
								{formatIsoDatum(reservierung.geplantes_datum)}
								<ZeilenDetails
									items={[
										<span key="kunde" className="font-medium text-foreground">
											{reservierung.kunde?.name ?? "–"}
										</span>,
										<span key="stand">
											{reservierung.stand?.bezeichnung ?? "–"}
										</span>,
										<span key="versand">
											{versandLabel(reservierung.versandart)}
										</span>,
										<StatusBadge key="status" status={reservierung.status} />,
										reservierung.anzahlungsbetrag === null ? null : (
											<span key="anzahlung">
												Anzahlung{" "}
												{euroFormat.format(reservierung.anzahlungsbetrag)}
											</span>
										),
										reservierung.anmerkung ? (
											<span key="anmerkung">{reservierung.anmerkung}</span>
										) : null,
									]}
								/>
							</TableCell>
							<TableCell className={`${nurAbSm} font-medium`}>
								{reservierung.kunde?.name ?? "–"}
							</TableCell>
							<TableCell className={nurAbSm}>
								{reservierung.stand?.bezeichnung ?? "–"}
							</TableCell>
							<TableCell className={nurAbSm}>
								{versandLabel(reservierung.versandart)}
							</TableCell>
							<TableCell className={`${nurAbSm} text-right whitespace-nowrap`}>
								{reservierung.anzahlungsbetrag === null
									? "–"
									: euroFormat.format(reservierung.anzahlungsbetrag)}
							</TableCell>
							<TableCell className={`${nurAbSm} max-w-40 truncate`}>
								{reservierung.anmerkung || "–"}
							</TableCell>
							<TableCell className={nurAbSm}>
								<StatusBadge status={reservierung.status} />
							</TableCell>
							<TableCell>
								<div className="flex flex-col items-end gap-1 sm:flex-row sm:justify-end sm:gap-2">
									{kannBearbeiten && (
										<ReservierungStatusToggle
											id={reservierung.id}
											status={reservierung.status}
										/>
									)}
									<ReservierungUebersichtDialog
										reservierung={reservierung}
										trigger={
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label="Reservierung ansehen"
											>
												<Eye />
											</Button>
										}
									/>
									{kannBearbeiten && (
										<>
											<ReservierungDialog
												mode="edit"
												saisonId={saisonId}
												staende={staende}
												kunden={kunden}
												reservierung={reservierung}
												trigger={
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label="Reservierung bearbeiten"
													>
														<Pencil />
													</Button>
												}
											/>
											<ConfirmDeleteForm
												action={deleteReservierungAction}
												id={reservierung.id}
												entity="Reservierung"
											/>
										</>
									)}
								</div>
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<TabellenFuss ausschnitt={ausschnitt} />
		</div>
	);
}
