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
import {
	type FilterEingabe,
	filtereZeilen,
	filterOptionen,
	leseSuchZustand,
	type SuchParams,
	schneideSeite,
} from "@/lib/filter";
import type { Preisempfehlung } from "@/lib/schemas/preisempfehlung";
import { ConfirmDeleteForm } from "../_crud/confirm-delete-form";
import { nurAbSm, ZeilenDetails } from "../_crud/zeilen-details";
import { euroFormat } from "../verkaeufe/format";
import { deletePreisempfehlungAction } from "./actions";
import { PreisempfehlungDialog } from "./preisempfehlung-dialog";

const PREISEMPFEHLUNGEN_FILTER_KEYS = ["art"] as const;

type ProduktOption = { id: string; art: string; bezeichnung: string };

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

/** Filterzustand und Produkt-Nachschlagewerk; die Empfehlungen kommen vom Aufrufer. */
async function ladeListenKontext(
	produkte: ProduktOption[],
	searchParams: Promise<SuchParams>,
) {
	const params = await searchParams;
	return {
		produktById: new Map(produkte.map((produkt) => [produkt.id, produkt])),
		...leseSuchZustand(params, PREISEMPFEHLUNGEN_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function PreisempfehlungenFilter({
	produkte,
	empfehlungen,
	searchParams,
}: {
	produkte: ProduktOption[];
	empfehlungen: Preisempfehlung[];
	searchParams: Promise<SuchParams>;
}) {
	const { produktById, q, aktiv, weitere } = await ladeListenKontext(
		produkte,
		searchParams,
	);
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
			weitereParams={weitere}
		/>
	);
}

/** Preisempfehlungen der gewählten Saison mit Produktname. */
export async function PreisempfehlungenList({
	saisonId,
	produkte,
	freieProdukte,
	empfehlungen,
	searchParams,
}: {
	saisonId: string;
	produkte: ProduktOption[];
	/** Produkte ohne Preisempfehlung in dieser Saison (für den Bearbeiten-Dialog). */
	freieProdukte: ProduktOption[];
	empfehlungen: Preisempfehlung[];
	searchParams: Promise<SuchParams>;
}) {
	const { produktById, q, aktiv, seite, proSeite } = await ladeListenKontext(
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

	const kannBearbeiten = await darfBearbeiten();
	if (treffer.length === 0) {
		return (
			<ListeLeer>
				Keine Preisempfehlungen für Suche oder Filter gefunden.
			</ListeLeer>
		);
	}

	const ausschnitt = schneideSeite(treffer, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Produkt</TableHead>
						<TableHead className={nurAbSm}>Art</TableHead>
						<TableHead className="text-right">Preis</TableHead>
						{kannBearbeiten && (
							<TableHead className="text-right">Aktion</TableHead>
						)}
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((empfehlung) => {
						const produkt = produktById.get(empfehlung.produkt_id);
						// Je Produkt eine Empfehlung pro Saison: aktuelles plus freie.
						const waehlbareProdukte = produkt
							? [produkt, ...freieProdukte]
							: freieProdukte;

						return (
							<TableRow key={empfehlung.id}>
								<TableCell className="font-medium">
									{produkt?.bezeichnung ?? "–"}
									<ZeilenDetails
										items={[<span key="art">{produkt?.art ?? "–"}</span>]}
									/>
								</TableCell>
								<TableCell className={nurAbSm}>{produkt?.art ?? "–"}</TableCell>
								<TableCell className="text-right whitespace-nowrap">
									{euroFormat.format(empfehlung.preis)}
								</TableCell>
								{kannBearbeiten && (
									<TableCell>
										<div className="flex justify-end gap-2">
											<PreisempfehlungDialog
												mode="edit"
												saisonId={saisonId}
												produkte={waehlbareProdukte}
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
								)}
							</TableRow>
						);
					})}
				</TableBody>
			</Table>
			<TabellenFuss ausschnitt={ausschnitt} />
		</div>
	);
}
