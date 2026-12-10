import { Pencil } from "lucide-react";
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
import { darfBearbeiten } from "@/lib/data/session";
import { getStaendeMitStandort, type StandMitStandort } from "@/lib/data/stand";
import {
	type FilterEingabe,
	filtereZeilen,
	filterOptionen,
	leseSuchZustand,
	type SuchParams,
	schneideSeite,
} from "@/lib/filter";
import { ConfirmDeleteForm } from "../_crud/confirm-delete-form";
import { nurAbSm, ZeilenDetails } from "../_crud/zeilen-details";
import { deleteStandAction } from "./actions";
import { StandDialog } from "./stand-dialog";

const STAENDE_FILTER_KEYS = ["ort"] as const;

function filtereStaende(
	staende: StandMitStandort[],
	{ q, filter }: FilterEingabe,
) {
	return {
		treffer: filtereZeilen(
			staende,
			{ q, filter },
			{
				suche: (stand) => [
					stand.bezeichnung,
					stand.standort?.plz.toString(),
					stand.standort?.ort,
					stand.standort?.adresse,
				],
				filter: { ort: (stand) => stand.standort?.ort },
			},
		),
		optionen: filterOptionen(staende, (stand) => stand.standort?.ort),
	};
}

async function ladeStaende(searchParams: Promise<SuchParams>) {
	const [staende, params] = await Promise.all([
		getStaendeMitStandort(),
		searchParams,
	]);
	return {
		staende,
		...leseSuchZustand(params, STAENDE_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function StaendeFilter({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { staende, q, aktiv, weitere } = await ladeStaende(searchParams);
	if (staende.length === 0) return null;

	const { treffer, optionen } = filtereStaende(staende, { q, filter: aktiv });

	return (
		<ListenFilter
			q={q}
			platzhalter="Stände durchsuchen…"
			definitionen={[{ key: "ort", label: "Ort", optionen }]}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={staende.length}
			weitereParams={weitere}
		/>
	);
}

/** Stände als Tabelle, nach Suche und Ort gefiltert. */
export async function StaendeList({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { staende, q, aktiv, seite, proSeite } =
		await ladeStaende(searchParams);

	if (staende.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Stände angelegt.
			</p>
		);
	}

	const { treffer } = filtereStaende(staende, { q, filter: aktiv });

	const kannBearbeiten = await darfBearbeiten();
	if (treffer.length === 0) {
		return <ListeLeer>Keine Stände für Suche oder Filter gefunden.</ListeLeer>;
	}

	const ausschnitt = schneideSeite(treffer, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Bezeichnung</TableHead>
						<TableHead className={nurAbSm}>PLZ</TableHead>
						<TableHead className={nurAbSm}>Ort</TableHead>
						<TableHead className={nurAbSm}>Adresse</TableHead>
						{kannBearbeiten && (
							<TableHead className="text-right">Aktion</TableHead>
						)}
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((stand) => (
						<TableRow key={stand.id}>
							<TableCell className="font-medium">
								{stand.bezeichnung}
								<ZeilenDetails
									items={[
										<span key="ort">
											{stand.standort?.plz ?? "–"} {stand.standort?.ort ?? ""}
										</span>,
										<span key="adresse">{stand.standort?.adresse ?? "–"}</span>,
									]}
								/>
							</TableCell>
							<TableCell className={nurAbSm}>
								{stand.standort?.plz ?? "–"}
							</TableCell>
							<TableCell className={nurAbSm}>
								{stand.standort?.ort ?? "–"}
							</TableCell>
							<TableCell className={nurAbSm}>
								{stand.standort?.adresse ?? "–"}
							</TableCell>
							{kannBearbeiten && (
								<TableCell>
									<div className="flex justify-end gap-2">
										<StandDialog
											mode="edit"
											stand={stand}
											trigger={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label="Stand bearbeiten"
												>
													<Pencil />
												</Button>
											}
										/>
										<ConfirmDeleteForm
											action={deleteStandAction}
											id={stand.id}
											entity="Stand"
										/>
									</div>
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
