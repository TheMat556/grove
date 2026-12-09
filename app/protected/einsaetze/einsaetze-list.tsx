import { ListeLeer } from "@/components/liste-leer";
import { TabellenFuss } from "@/components/tabellen-fuss";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { getEinsaetzeBySaisonId } from "@/lib/data/einsatz";
import { leseSuchZustand, type SuchParams, schneideSeite } from "@/lib/filter";
import { formatIsoDatum } from "@/lib/saison";

/** Einsätze der Saison: Tag, Profil, Stand – verdeckt, gelesen, seitenweise. */
export async function EinsaetzeList({
	saisonId,
	searchParams,
}: {
	saisonId: string;
	searchParams: Promise<SuchParams>;
}) {
	const { seite, proSeite } = leseSuchZustand(await searchParams, []);
	const einsaetze = await getEinsaetzeBySaisonId(saisonId);

	if (einsaetze.length === 0) {
		return (
			<ListeLeer>
				Noch keine Einsätze – sie entstehen mit dem ersten Verkauf.
			</ListeLeer>
		);
	}

	const ausschnitt = schneideSeite(einsaetze, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Zeitraum</TableHead>
						<TableHead>Profil</TableHead>
						<TableHead>Stand</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((einsatz) => (
						<TableRow key={einsatz.id}>
							<TableCell className="whitespace-nowrap font-medium">
								{formatIsoDatum(einsatz.von)}
								{einsatz.bis && einsatz.bis !== einsatz.von
									? ` – ${formatIsoDatum(einsatz.bis)}`
									: ""}
							</TableCell>
							<TableCell>{einsatz.profil?.name ?? "–"}</TableCell>
							<TableCell>{einsatz.stand?.bezeichnung ?? "–"}</TableCell>
						</TableRow>
					))}
				</TableBody>
			</Table>
			<TabellenFuss ausschnitt={ausschnitt} />
		</div>
	);
}
