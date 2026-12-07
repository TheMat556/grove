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
import { getPreisempfehlungenBySaisonId } from "@/lib/data/preisempfehlung";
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
import { euroFormat } from "../verkaeufe/format";
import { deletePreisempfehlungAction } from "./actions";
import { PreisempfehlungDialog } from "./preisempfehlung-dialog";

export const PREISEMPFEHLUNGEN_FILTER_KEYS = ["art"] as const;

type Preisempfehlung = Awaited<
	ReturnType<typeof getPreisempfehlungenBySaisonId>
>[number];
type ProduktOption = { id: string; art: string; bezeichnung: string };
type FilterEingabe = { q?: string; filter: Record<string, string[]> };

function filterePreisempfehlungen(
	empfehlungen: Preisempfehlung[],
	produktById: Map<string, ProduktOption>,
	{ q, filter }: FilterEingabe,
) {
	const produkt = (produktId: string) => produktById.get(produktId);

	return {
		treffer: filtereZeilen(
			empfehlungen,
			{ q, filter },
			{
				suche: (empfehlung) => [
					produkt(empfehlung.produkt_id)?.bezeichnung,
					produkt(empfehlung.produkt_id)?.art,
				],
				filter: { art: (empfehlung) => produkt(empfehlung.produkt_id)?.art },
			},
		),
		optionen: filterOptionen(
			empfehlungen,
			(empfehlung) => produkt(empfehlung.produkt_id)?.art,
		),
	};
}

async function ladePreisempfehlungen(
	saisonId: string,
	produkte: ProduktOption[],
	searchParams: Promise<SuchParams>,
) {
	const [empfehlungen, params] = await Promise.all([
		getPreisempfehlungenBySaisonId(saisonId),
		searchParams,
	]);
	return {
		empfehlungen,
		produktById: new Map(produkte.map((produkt) => [produkt.id, produkt])),
		params,
		q: paramWert(params[SUCH_PARAM]) ?? "",
		aktiv: leseFilter(params, PREISEMPFEHLUNGEN_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function PreisempfehlungenFilter({
	saisonId,
	produkte,
	searchParams,
}: {
	saisonId: string;
	produkte: ProduktOption[];
	searchParams: Promise<SuchParams>;
}) {
	const { empfehlungen, produktById, params, q, aktiv } =
		await ladePreisempfehlungen(saisonId, produkte, searchParams);
	if (empfehlungen.length === 0) return null;

	const { treffer, optionen } = filterePreisempfehlungen(
		empfehlungen,
		produktById,
		{ q, filter: aktiv },
	);

	return (
		<ListenFilter
			q={q}
			platzhalter="Preisempfehlungen durchsuchen…"
			definitionen={[{ key: "art", label: "Art", optionen }]}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={empfehlungen.length}
			weitereParams={restlicheParams(params, [
				SUCH_PARAM,
				...PREISEMPFEHLUNGEN_FILTER_KEYS,
			])}
		/>
	);
}

/** Preisempfehlungen der gewählten Saison mit Produktname. */
export async function PreisempfehlungenList({
	saisonId,
	produkte,
	searchParams,
}: {
	saisonId: string;
	produkte: ProduktOption[];
	searchParams: Promise<SuchParams>;
}) {
	const { empfehlungen, produktById, q, aktiv } = await ladePreisempfehlungen(
		saisonId,
		produkte,
		searchParams,
	);

	if (empfehlungen.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Preisempfehlungen in dieser Saison.
			</p>
		);
	}

	const { treffer } = filterePreisempfehlungen(empfehlungen, produktById, {
		q,
		filter: aktiv,
	});

	if (treffer.length === 0) {
		return (
			<ListeLeer>
				Keine Preisempfehlungen für Suche oder Filter gefunden.
			</ListeLeer>
		);
	}

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Produkt</TableHead>
						<TableHead>Art</TableHead>
						<TableHead className="text-right">Preis</TableHead>
						<TableHead className="text-right">Aktion</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{treffer.map((empfehlung) => {
						const produkt = produktById.get(empfehlung.produkt_id);

						return (
							<TableRow key={empfehlung.id}>
								<TableCell className="font-medium">
									{produkt?.bezeichnung ?? "–"}
								</TableCell>
								<TableCell>{produkt?.art ?? "–"}</TableCell>
								<TableCell className="text-right whitespace-nowrap">
									{euroFormat.format(empfehlung.preis)}
								</TableCell>
								<TableCell>
									<div className="flex justify-end gap-2">
										<PreisempfehlungDialog
											mode="edit"
											saisonId={saisonId}
											produkte={produkte}
											empfehlung={empfehlung}
											trigger={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label="Preisempfehlung bearbeiten"
												>
													<Pencil />
												</Button>
											}
										/>
										<ConfirmDeleteForm
											action={deletePreisempfehlungAction}
											id={empfehlung.id}
											entity="Preisempfehlung"
										/>
									</div>
								</TableCell>
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
		</div>
	);
}
