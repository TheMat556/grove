import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Button } from "@/components/ui/button";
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
	const [produkte, kannBearbeiten] = await Promise.all([
		getProdukte(),
		darfBearbeiten(),
	]);
	const saisonName = saisons.find((saison) => saison.id === selectedId)?.name;
	const bereit = !!selectedId && produkte.length > 0;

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
							saisonId={selectedId}
							produkte={produkte}
							searchParams={searchParams}
						/>
					</Suspense>
				) : undefined
			}
			aktion={
				selectedId && kannBearbeiten ? (
					<PreisempfehlungDialog
						mode="create"
						saisonId={selectedId}
						produkte={produkte}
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
					searchParams={searchParams}
				/>
			) : null}
		</SaisonBereich>
	);
}
