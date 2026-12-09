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
import { getKunden } from "@/lib/data/kunde";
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
import { deleteKundeAction } from "./actions";
import { KundeDialog } from "./kunde-dialog";

const KUNDEN_FILTER_KEYS = ["typ"] as const;

const TYP_LABELS = { firma: "Firma", privat: "Privat" };

type Kunde = Awaited<ReturnType<typeof getKunden>>[number];

const kundeTyp = (kunde: Kunde) => (kunde.ist_firma ? "firma" : "privat");

function filtereKunden(kunden: Kunde[], { q, filter }: FilterEingabe) {
	return {
		treffer: filtereZeilen(
			kunden,
			{ q, filter },
			{
				suche: (kunde) => [
					kunde.name,
					kunde.telefon,
					kunde.plz,
					kunde.adresse,
					TYP_LABELS[kundeTyp(kunde)],
				],
				filter: { typ: kundeTyp },
			},
		),
		optionen: filterOptionen(kunden, kundeTyp, TYP_LABELS),
	};
}

async function ladeKunden(searchParams: Promise<SuchParams>) {
	const [kunden, params] = await Promise.all([getKunden(), searchParams]);
	return {
		kunden,
		...leseSuchZustand(params, KUNDEN_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function KundenFilter({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { kunden, q, aktiv, weitere } = await ladeKunden(searchParams);
	if (kunden.length === 0) return null;

	const { treffer, optionen } = filtereKunden(kunden, { q, filter: aktiv });

	return (
		<ListenFilter
			q={q}
			platzhalter="Kunden durchsuchen…"
			definitionen={[{ key: "typ", label: "Typ", optionen }]}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={kunden.length}
			weitereParams={weitere}
		/>
	);
}

/** Kundenliste als Tabelle mit Bearbeiten-Dialog und Löschen je Zeile. */
export async function KundenList({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { kunden, q, aktiv, seite, proSeite } = await ladeKunden(searchParams);

	if (kunden.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Kunden angelegt.
			</p>
		);
	}

	const { treffer } = filtereKunden(kunden, { q, filter: aktiv });

	const kannBearbeiten = await darfBearbeiten();
	if (treffer.length === 0) {
		return <ListeLeer>Keine Kunden für Suche oder Filter gefunden.</ListeLeer>;
	}

	const ausschnitt = schneideSeite(treffer, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Name</TableHead>
						<TableHead>Typ</TableHead>
						<TableHead>Telefon</TableHead>
						<TableHead>PLZ</TableHead>
						<TableHead>Adresse</TableHead>
						{kannBearbeiten && (
							<TableHead className="text-right">Aktion</TableHead>
						)}
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((kunde) => (
						<TableRow key={kunde.id}>
							<TableCell className="font-medium">{kunde.name}</TableCell>
							<TableCell>{TYP_LABELS[kundeTyp(kunde)]}</TableCell>
							<TableCell>{kunde.telefon}</TableCell>
							<TableCell>{kunde.plz || "–"}</TableCell>
							<TableCell>{kunde.adresse}</TableCell>
							{kannBearbeiten && (
								<TableCell>
									<div className="flex justify-end gap-2">
										<KundeDialog
											mode="edit"
											kunde={kunde}
											trigger={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label="Kunde bearbeiten"
												>
													<Pencil />
												</Button>
											}
										/>
										<ConfirmDeleteForm
											action={deleteKundeAction}
											id={kunde.id}
											entity="Kunde"
										/>
									</div>
								</TableCell>
							)}
						</TableRow>
					))}
				</TableBody>
			</Table>
			<TabellenFuss
				seite={ausschnitt.seite}
				seiten={ausschnitt.seiten}
				proSeite={ausschnitt.proSeite}
				gesamt={ausschnitt.gesamt}
				sichtbar={ausschnitt.zeilen.length}
			/>
		</div>
	);
}
