import { Eye, Pencil } from "lucide-react";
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
	getReservierungenMitDetails,
	type ReservierungMitDetails,
} from "@/lib/data/reservierung";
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
import { euroFormat, StatusBadge, versandLabel } from "../verkaeufe/format";
import { deleteReservierungAction } from "./actions";
import { ReservierungDialog } from "./reservierung-dialog";
import { ReservierungUebersichtDialog } from "./reservierung-uebersicht-dialog";
import { ReservierungStatusToggle } from "./status-toggle";

export const RESERVIERUNGEN_FILTER_KEYS = ["status", "stand"] as const;

const STATUS_LABELS: Record<string, string> = {
	offen: "Offen",
	erfuellt: "Erfüllt",
	storniert: "Storniert",
};

type FilterEingabe = { q?: string; filter: Record<string, string[]> };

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
					STATUS_LABELS[reservierung.status],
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
					STATUS_LABELS,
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
		params,
		q: paramWert(params[SUCH_PARAM]) ?? "",
		aktiv: leseFilter(params, RESERVIERUNGEN_FILTER_KEYS),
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
	const { reservierungen, params, q, aktiv } = await ladeReservierungen(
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
			weitereParams={restlicheParams(params, [
				SUCH_PARAM,
				...RESERVIERUNGEN_FILTER_KEYS,
			])}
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
	const { reservierungen, q, aktiv } = await ladeReservierungen(
		saisonId,
		searchParams,
	);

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

	if (treffer.length === 0) {
		return (
			<ListeLeer>
				Keine Reservierungen für Suche oder Filter gefunden.
			</ListeLeer>
		);
	}

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Datum</TableHead>
						<TableHead>Kunde</TableHead>
						<TableHead>Stand</TableHead>
						<TableHead>Versand</TableHead>
						<TableHead className="text-right">Anzahlung</TableHead>
						<TableHead>Anmerkung</TableHead>
						<TableHead>Status</TableHead>
						<TableHead className="text-right">Aktion</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{treffer.map((reservierung) => (
						<TableRow key={reservierung.id}>
							<TableCell className="whitespace-nowrap">
								{formatIsoDatum(reservierung.geplantes_datum)}
							</TableCell>
							<TableCell className="font-medium">
								{reservierung.kunde?.name ?? "–"}
							</TableCell>
							<TableCell>{reservierung.stand?.bezeichnung ?? "–"}</TableCell>
							<TableCell>{versandLabel(reservierung.versandart)}</TableCell>
							<TableCell className="text-right whitespace-nowrap">
								{reservierung.anzahlungsbetrag === null
									? "–"
									: euroFormat.format(reservierung.anzahlungsbetrag)}
							</TableCell>
							<TableCell className="max-w-40 truncate">
								{reservierung.anmerkung || "–"}
							</TableCell>
							<TableCell>
								<StatusBadge status={reservierung.status} />
							</TableCell>
							<TableCell>
								<div className="flex justify-end gap-2">
									<ReservierungStatusToggle
										id={reservierung.id}
										status={reservierung.status}
									/>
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
								</div>
							</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
