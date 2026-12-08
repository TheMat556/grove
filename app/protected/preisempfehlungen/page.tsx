import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Button } from "@/components/ui/button";
import { getPreisempfehlungenBySaisonId } from "@/lib/data/preisempfehlung";
import { getProdukte } from "@/lib/data/produkt";
import { darfBearbeiten } from "@/lib/data/session";
import type { SuchParams } from "@/lib/filter";
import { getSaisonSelection } from "@/lib/saison-context";
import { SaisonBereich } from "../_crud/saison-bereich";
import { PreisempfehlungDialog } from "./preisempfehlung-dialog";
import {
	PreisempfehlungenFilter,
	PreisempfehlungenList,
} from "./preisempfehlungen-list";

export default function PreisempfehlungenPage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	// Cookie-Zugriff (Saisonwahl) muss unter Suspense liegen, sonst blockiert er
	// den Prerender der ganzen Route.
	return (
		<Suspense fallback={<LadeSpinner />}>
			<PreisempfehlungenInhalt searchParams={searchParams} />
		</Suspense>
	);
}

/** Preisempfehlungen der gewählten Saison: Kopfzeile mit Anlegen-Dialog, darunter die Liste. */
async function PreisempfehlungenInhalt({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { saisons, selectedId } = await getSaisonSelection();
	const [produkte, kannBearbeiten, empfehlungen] = await Promise.all([
		getProdukte(),
		darfBearbeiten(),
		selectedId
			? getPreisempfehlungenBySaisonId(selectedId)
			: Promise.resolve([]),
	]);
	const saisonName = saisons.find((saison) => saison.id === selectedId)?.name;
	const bereit = !!selectedId && produkte.length > 0;
	// Je Produkt darf es pro Saison nur eine Preisempfehlung geben (DB-Constraint):
	// bereits belegte Produkte tauchen im Anlegen-Dialog nicht auf.
	const belegteProduktIds = new Set(
		empfehlungen.map((empfehlung) => empfehlung.produkt_id),
	);
	const freieProdukte = produkte.filter(
		(produkt) => !belegteProduktIds.has(produkt.id),
	);

	return (
		<SaisonBereich
			titel="Preisempfehlungen"
			beschreibung="Richtpreise je Produkt, sichtbar im Verkauf-Dialog."
			saisonName={saisonName}
			bereit={bereit}
			hinweis={
				selectedId
					? "Lege zuerst mindestens ein Produkt an."
					: "Lege zuerst eine Saison an."
			}
			filter={
				selectedId ? (
					<Suspense fallback={<ListenFilterSkeleton />}>
						<PreisempfehlungenFilter
							produkte={produkte}
							empfehlungen={empfehlungen}
							searchParams={searchParams}
						/>
					</Suspense>
				) : undefined
			}
			aktion={
				selectedId && kannBearbeiten && freieProdukte.length > 0 ? (
					<PreisempfehlungDialog
						mode="create"
						saisonId={selectedId}
						produkte={freieProdukte}
						trigger={
							<Button
								size="lg"
								aria-label="Preisempfehlung anlegen"
								className="shrink-0"
							>
								<Plus />
								<span className="hidden sm:inline">
									Preisempfehlung anlegen
								</span>
							</Button>
						}
					/>
				) : undefined
			}
		>
			{selectedId ? (
				<PreisempfehlungenList
					saisonId={selectedId}
					produkte={produkte}
					freieProdukte={freieProdukte}
					empfehlungen={empfehlungen}
					searchParams={searchParams}
				/>
			) : null}
		</SaisonBereich>
	);
}
