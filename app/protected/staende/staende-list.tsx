import { Pencil } from "lucide-react";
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
import { getStaendeMitStandort, type StandMitStandort } from "@/lib/data/stand";
import {
	filtereZeilen,
	filterOptionen,
	leseFilter,
	paramWert,
	restlicheParams,
	SUCH_PARAM,
	type SuchParams,
} from "@/lib/filter";
import { ConfirmDeleteForm } from "../_crud/confirm-delete-form";
import { deleteStandAction } from "./actions";
import { StandDialog } from "./stand-dialog";

export const STAENDE_FILTER_KEYS = ["ort"] as const;

type FilterEingabe = { q?: string; filter: Record<string, string[]> };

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
		params,
		q: paramWert(params[SUCH_PARAM]) ?? "",
		aktiv: leseFilter(params, STAENDE_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function StaendeFilter({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { staende, params, q, aktiv } = await ladeStaende(searchParams);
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
			weitereParams={restlicheParams(params, [
				SUCH_PARAM,
				...STAENDE_FILTER_KEYS,
			])}
		/>
	);
}

/** Stände als Tabelle, nach Suche und Ort gefiltert. */
export async function StaendeList({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { staende, q, aktiv } = await ladeStaende(searchParams);

	if (staende.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Stände angelegt.
			</p>
		);
	}

	const { treffer } = filtereStaende(staende, { q, filter: aktiv });

	if (treffer.length === 0) {
		return <ListeLeer>Keine Stände für Suche oder Filter gefunden.</ListeLeer>;
	}

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Bezeichnung</TableHead>
						<TableHead>PLZ</TableHead>
						<TableHead>Ort</TableHead>
						<TableHead>Adresse</TableHead>
						<TableHead className="text-right">Aktion</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{treffer.map((stand) => (
						<TableRow key={stand.id}>
							<TableCell className="font-medium">{stand.bezeichnung}</TableCell>
							<TableCell>{stand.standort?.plz ?? "–"}</TableCell>
							<TableCell>{stand.standort?.ort ?? "–"}</TableCell>
							<TableCell>{stand.standort?.adresse ?? "–"}</TableCell>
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
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
