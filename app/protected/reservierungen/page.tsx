import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Button } from "@/components/ui/button";
import { getKunden } from "@/lib/data/kunde";
import { darfBearbeiten } from "@/lib/data/session";
import { getStaende } from "@/lib/data/stand";
import {
	getVerkaeufeMitDetails,
	type VerkaufMitDetails,
} from "@/lib/data/verkauf";
import type { SuchParams } from "@/lib/filter";
import { formatIsoDatum } from "@/lib/saison";
import { getSaisonSelection } from "@/lib/saison-context";
import { SaisonBereich } from "../_crud/saison-bereich";
import { euroFormat } from "../verkaeufe/format";
import { ReservierungDialog } from "./reservierung-dialog";
import {
	ReservierungenFilter,
	ReservierungenList,
} from "./reservierungen-list";

export default function ReservierungenPage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	// Cookie-Zugriff (Saisonwahl) muss unter Suspense liegen, sonst blockiert er
	// den Prerender der ganzen Route.
	return (
		<Suspense fallback={<LadeSpinner />}>
			<ReservierungenInhalt searchParams={searchParams} />
		</Suspense>
	);
}

/**
 * Verkauf-Auswahl: Kopfzeile (Datum, Stand, Verkäufer) und darunter – durch
 * einen Pfeil abgesetzt – Baumhöhe(n) und Gesamtpreis.
 */
function verkaufOption(verkauf: VerkaufMitDetails) {
	const hoehen = [
		...new Set(
			verkauf.positionen
				.map((position) => position.hoehe_cm)
				.filter((hoehe) => hoehe > 0),
		),
	];
	const details = [
		hoehen.length > 0 ? `${hoehen.join("/")} cm` : null,
		euroFormat.format(verkauf.preis_gesamt),
	]
		.filter(Boolean)
		.join(" · ");

	return {
		label: [
			formatIsoDatum(verkauf.verkauft_am.slice(0, 10)),
			verkauf.stand?.bezeichnung ?? "–",
			verkauf.verkaeufer?.name ?? "–",
		].join(" · "),
		details,
	};
}

/** Reservierungen der gewählten Saison: Kopfzeile mit Anlegen-Dialog, darunter die Liste. */
async function ReservierungenInhalt({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { saisons, selectedId } = await getSaisonSelection();
	const [staende, kunden, verkaeufe, kannBearbeiten] = await Promise.all([
		getStaende(),
		getKunden(),
		selectedId ? getVerkaeufeMitDetails(selectedId) : Promise.resolve([]),
		darfBearbeiten(),
	]);
	const saisonName = saisons.find((saison) => saison.id === selectedId)?.name;
	const bereit = !!selectedId && staende.length > 0;
	// Nur eigenständige Verkäufe (ohne Reservierung) lassen sich verknüpfen.
	const verkaufsOptionen = verkaeufe
		.filter((verkauf) => !verkauf.reservierung_id)
		.map((verkauf) => ({ id: verkauf.id, ...verkaufOption(verkauf) }));

	return (
		<SaisonBereich
			titel="Reservierungen"
			beschreibung="Reservierungen mit Kunde, Stand und Termin."
			saisonName={saisonName}
			bereit={bereit}
			hinweis={
				selectedId
					? "Lege zuerst mindestens einen Stand an."
					: "Lege zuerst eine Saison an."
			}
			filter={
				selectedId ? (
					<Suspense fallback={<ListenFilterSkeleton />}>
						<ReservierungenFilter
							saisonId={selectedId}
							searchParams={searchParams}
						/>
					</Suspense>
				) : undefined
			}
			aktion={
				selectedId && kannBearbeiten ? (
					<ReservierungDialog
						mode="create"
						saisonId={selectedId}
						staende={staende}
						kunden={kunden}
						verkaeufe={verkaufsOptionen}
						trigger={
							<Button
								size="lg"
								aria-label="Reservierung anlegen"
								className="shrink-0"
							>
								<Plus />
								<span className="hidden sm:inline">Reservierung anlegen</span>
							</Button>
						}
					/>
				) : undefined
			}
		>
			{selectedId ? (
				<ReservierungenList
					saisonId={selectedId}
					staende={staende}
					kunden={kunden}
					searchParams={searchParams}
				/>
			) : null}
		</SaisonBereich>
	);
}
