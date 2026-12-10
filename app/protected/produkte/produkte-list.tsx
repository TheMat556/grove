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
import { getProdukte } from "@/lib/data/produkt";
import { darfBearbeiten } from "@/lib/data/session";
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
import { deleteProduktAction } from "./actions";
import { ProduktDialog } from "./produkt-dialog";

const PRODUKTE_FILTER_KEYS = ["art"] as const;

type Produkt = Awaited<ReturnType<typeof getProdukte>>[number];

function filtereProdukte(produkte: Produkt[], { q, filter }: FilterEingabe) {
	return {
		treffer: filtereZeilen(
			produkte,
			{ q, filter },
			{
				suche: (produkt) => [produkt.bezeichnung, produkt.art],
				filter: { art: (produkt) => produkt.art },
			},
		),
		optionen: filterOptionen(produkte, (produkt) => produkt.art),
	};
}

async function ladeProdukte(searchParams: Promise<SuchParams>) {
	const [produkte, params] = await Promise.all([getProdukte(), searchParams]);
	return {
		produkte,
		...leseSuchZustand(params, PRODUKTE_FILTER_KEYS, ["error"]),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function ProdukteFilter({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { produkte, q, aktiv, weitere } = await ladeProdukte(searchParams);
	if (produkte.length === 0) return null;

	const { treffer, optionen } = filtereProdukte(produkte, { q, filter: aktiv });

	return (
		<ListenFilter
			q={q}
			platzhalter="Produkte durchsuchen…"
			definitionen={[{ key: "art", label: "Art", optionen }]}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={produkte.length}
			weitereParams={weitere}
		/>
	);
}

/** Produktliste als Tabelle mit Bearbeiten-Dialog und Löschen je Zeile. */
export async function ProdukteList({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { produkte, q, aktiv, seite, proSeite } =
		await ladeProdukte(searchParams);

	if (produkte.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Produkte angelegt.
			</p>
		);
	}

	const { treffer } = filtereProdukte(produkte, { q, filter: aktiv });

	const kannBearbeiten = await darfBearbeiten();
	if (treffer.length === 0) {
		return (
			<ListeLeer>Keine Produkte für Suche oder Filter gefunden.</ListeLeer>
		);
	}

	const ausschnitt = schneideSeite(treffer, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Bezeichnung</TableHead>
						<TableHead className={nurAbSm}>Art</TableHead>
						<TableHead className={nurAbSm}>Größe</TableHead>
						{kannBearbeiten && (
							<TableHead className="text-right">Aktion</TableHead>
						)}
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((produkt) => (
						<TableRow key={produkt.id}>
							<TableCell className="font-medium">
								{produkt.bezeichnung}
								<ZeilenDetails
									items={[
										<span key="art">{produkt.art}</span>,
										<span key="groesse">
											{produkt.von_cm}–{produkt.bis_cm} cm
										</span>,
									]}
								/>
							</TableCell>
							<TableCell className={nurAbSm}>{produkt.art}</TableCell>
							<TableCell className={nurAbSm}>
								{produkt.von_cm}–{produkt.bis_cm} cm
							</TableCell>
							{kannBearbeiten && (
								<TableCell>
									<div className="flex justify-end gap-2">
										<ProduktDialog
											mode="edit"
											produkt={produkt}
											trigger={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label="Produkt bearbeiten"
												>
													<Pencil />
												</Button>
											}
										/>
										<ConfirmDeleteForm
											action={deleteProduktAction}
											id={produkt.id}
											entity="Produkt"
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
