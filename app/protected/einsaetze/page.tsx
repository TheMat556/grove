import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import type { SuchParams } from "@/lib/filter";
import { getSaisonSelection } from "@/lib/saison-context";
import { SaisonBereich } from "../_crud/saison-bereich";
import { EinsaetzeList } from "./einsaetze-list";

export default function EinsaetzePage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	// Cookie-Zugriff (Saisonwahl) muss unter Suspense liegen, sonst blockiert er
	// den Prerender der ganzen Route.
	return (
		<Suspense fallback={<LadeSpinner />}>
			<EinsaetzeInhalt searchParams={searchParams} />
		</Suspense>
	);
}

/** Einsätze der gewählten Saison – automatisch aus den Verkäufen je Tag. */
async function EinsaetzeInhalt({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { saisons, selectedId } = await getSaisonSelection();
	const saisonName = saisons.find((saison) => saison.id === selectedId)?.name;

	return (
		<SaisonBereich
			titel="Einsätze"
			beschreibung="Je Profil der Stand mit den meisten Verkäufen – zusammenhängende Tage am selben Stand werden zu einem Zeitraum."
			saisonName={saisonName}
			bereit={!!selectedId}
			hinweis="Lege zuerst eine Saison an."
		>
			<Suspense fallback={<LadeSpinner />}>
				{selectedId ? (
					<EinsaetzeList saisonId={selectedId} searchParams={searchParams} />
				) : null}
			</Suspense>
		</SaisonBereich>
	);
}
