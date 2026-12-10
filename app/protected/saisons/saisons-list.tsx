import { Pencil } from "lucide-react";
import { ListeLeer } from "@/components/liste-leer";
import { ListenFilter } from "@/components/listen-filter";
import { TabellenFuss } from "@/components/tabellen-fuss";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { getSaisons } from "@/lib/data/saison";
import { darfBearbeiten } from "@/lib/data/session";
import {
	type FilterEingabe,
	filtereZeilen,
	filterOptionen,
	leseSuchZustand,
	type SuchParams,
	schneideSeite,
} from "@/lib/filter";
import { formatIsoDatum, istAktiv } from "@/lib/saison";
import { nurAbSm, ZeilenDetails } from "../_crud/zeilen-details";
import { SaisonDialog } from "./saison-dialog";

const SAISONS_FILTER_KEYS = ["status"] as const;

const STATUS_LABELS = { aktiv: "Aktiv", inaktiv: "Inaktiv" };

type Saison = Awaited<ReturnType<typeof getSaisons>>[number];

const saisonStatus = (saison: Saison) =>
	istAktiv(saison.start_datum, saison.end_datum) ? "aktiv" : "inaktiv";

function filtereSaisons(saisons: Saison[], { q, filter }: FilterEingabe) {
	return {
		treffer: filtereZeilen(
			saisons,
			{ q, filter },
			{
				suche: (saison) => [saison.name],
				filter: { status: saisonStatus },
			},
		),
		optionen: filterOptionen(saisons, saisonStatus, STATUS_LABELS),
	};
}

async function ladeSaisons(searchParams: Promise<SuchParams>) {
	const [saisons, params] = await Promise.all([getSaisons(), searchParams]);
	return {
		saisons,
		...leseSuchZustand(params, SAISONS_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function SaisonsFilter({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { saisons, q, aktiv, weitere } = await ladeSaisons(searchParams);
	if (saisons.length === 0) return null;

	const { treffer, optionen } = filtereSaisons(saisons, { q, filter: aktiv });

	return (
		<ListenFilter
			q={q}
			platzhalter="Saisons durchsuchen…"
			definitionen={[{ key: "status", label: "Status", optionen }]}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={saisons.length}
			weitereParams={weitere}
		/>
	);
}

/** Saisons als Tabelle, nach Suche und Aktiv-Status gefiltert. */
export async function SaisonsList({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { saisons, q, aktiv, seite, proSeite } =
		await ladeSaisons(searchParams);

	if (saisons.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Saisons angelegt.
			</p>
		);
	}

	const { treffer } = filtereSaisons(saisons, { q, filter: aktiv });

	const kannBearbeiten = await darfBearbeiten();
	if (treffer.length === 0) {
		return <ListeLeer>Keine Saisons für Suche oder Filter gefunden.</ListeLeer>;
	}

	const ausschnitt = schneideSeite(treffer, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Name</TableHead>
						<TableHead className={nurAbSm}>Start</TableHead>
						<TableHead className={nurAbSm}>Ende</TableHead>
						<TableHead className={nurAbSm}>Aktiv</TableHead>
						{kannBearbeiten && (
							<TableHead className="text-right">Aktion</TableHead>
						)}
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((saison) => (
						<TableRow key={saison.id}>
							<TableCell className="font-medium">
								{saison.name}
								<ZeilenDetails
									items={[
										<span key="zeitraum">
											{formatIsoDatum(saison.start_datum)} –{" "}
											{formatIsoDatum(saison.end_datum)}
										</span>,
										saisonStatus(saison) === "aktiv" ? (
											<span key="aktiv">Aktiv</span>
										) : null,
									]}
								/>
							</TableCell>
							<TableCell className={nurAbSm}>
								{formatIsoDatum(saison.start_datum)}
							</TableCell>
							<TableCell className={nurAbSm}>
								{formatIsoDatum(saison.end_datum)}
							</TableCell>
							<TableCell className={nurAbSm}>
								{saisonStatus(saison) === "aktiv" ? (
									<Badge>Aktiv</Badge>
								) : (
									<span className="text-muted-foreground">–</span>
								)}
							</TableCell>
							{kannBearbeiten && (
								<TableCell className="text-right">
									<SaisonDialog
										mode="edit"
										saison={saison}
										trigger={
											<Button
												variant="ghost"
												size="icon-sm"
												aria-label="Saison bearbeiten"
											>
												<Pencil />
											</Button>
										}
									/>
								</TableCell>
							)}
						</TableRow>
					))}
				</TableBody>
			</Table>
			<TabellenFuss ausschnitt={ausschnitt} />
		</div>
	);
}
