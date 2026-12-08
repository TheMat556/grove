import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Button } from "@/components/ui/button";
import { getKunden } from "@/lib/data/kunde";
import { getPreisempfehlungenBySaisonId } from "@/lib/data/preisempfehlung";
import { getProdukte } from "@/lib/data/produkt";
import { darfBearbeiten } from "@/lib/data/session";
import { getStaende } from "@/lib/data/stand";
import type { SuchParams } from "@/lib/filter";
import { getSaisonSelection } from "@/lib/saison-context";
import { SaisonBereich } from "../_crud/saison-bereich";
import { VerkaeufeFilter, VerkaeufeList } from "./verkaeufe-list";
import { VerkaufDialog } from "./verkauf-dialog";

export default function VerkaeufePage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	// Cookie-Zugriff (Saisonwahl) muss unter Suspense liegen, sonst blockiert er
	// den Prerender der ganzen Route.
	return (
		<Suspense fallback={<LadeSpinner />}>
			<VerkaeufeInhalt searchParams={searchParams} />
		</Suspense>
	);
}

/** Verkäufe der gewählten Saison: Kopfzeile mit Erfassen-Dialog, darunter die Liste. */
async function VerkaeufeInhalt({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { saisons, selectedId } = await getSaisonSelection();
	const [staende, produkte, kunden, preisempfehlungen, kannBearbeiten] =
		await Promise.all([
			getStaende(),
			getProdukte(),
			getKunden(),
			selectedId
				? getPreisempfehlungenBySaisonId(selectedId)
				: Promise.resolve([]),
			darfBearbeiten(),
		]);
	const preise = Object.fromEntries(
		preisempfehlungen.map((empfehlung) => [
			empfehlung.produkt_id,
			empfehlung.preis,
		]),
	);
	const saisonName = saisons.find((saison) => saison.id === selectedId)?.name;
	const bereit = !!selectedId && staende.length > 0 && produkte.length > 0;

	return (
		<SaisonBereich
			titel="Verkäufe"
			beschreibung="Verkäufe erfassen und einsehen."
			saisonName={saisonName}
			bereit={bereit}
			hinweis={
				selectedId
					? "Lege zuerst mindestens einen Stand und ein Produkt an."
					: "Lege zuerst eine Saison an."
			}
			filter={
				selectedId ? (
					<Suspense fallback={<ListenFilterSkeleton />}>
						<VerkaeufeFilter
							saisonId={selectedId}
							searchParams={searchParams}
						/>
					</Suspense>
				) : undefined
			}
			aktion={
				selectedId && kannBearbeiten ? (
					<VerkaufDialog
						saisonId={selectedId}
						staende={staende}
						produkte={produkte}
						preise={preise}
						kunden={kunden}
						trigger={
							<Button
								size="lg"
								aria-label="Verkauf erfassen"
								className="shrink-0"
							>
								<Plus />
								<span className="hidden sm:inline">Verkauf erfassen</span>
							</Button>
						}
					/>
				) : undefined
			}
		>
			<Suspense fallback={<LadeSpinner />}>
				{selectedId ? (
					<VerkaeufeList
						saisonId={selectedId}
						staende={staende}
						produkte={produkte}
						preise={preise}
						kunden={kunden}
						searchParams={searchParams}
					/>
				) : null}
			</Suspense>
		</SaisonBereich>
	);
}
