import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { FilterLeiste } from "../_crud/filter-leiste";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { SeitenKopf } from "../_crud/seiten-kopf";
import { KundeDialog } from "./kunde-dialog";
import { KundenFilter, KundenList } from "./kunden-list";

/** Kunden-Seite: Kopfzeile mit Anlegen-Dialog, darunter Filter und Kundenliste. */
export default function KundenPage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<SeitenKopf
				titel="Kunden"
				beschreibung="Kunden mit Kontaktdaten anlegen und bearbeiten."
				aktion={
					<NurBearbeiter>
						<KundeDialog
							mode="create"
							trigger={
								<Button
									size="lg"
									aria-label="Kunde anlegen"
									className="shrink-0"
								>
									<Plus />
									<span className="hidden sm:inline">Kunde anlegen</span>
								</Button>
							}
						/>
					</NurBearbeiter>
				}
			/>

			<div className="flex flex-col gap-3">
				<FilterLeiste>
					<KundenFilter searchParams={searchParams} />
				</FilterLeiste>
				<Suspense fallback={<LadeSpinner />}>
					<KundenList searchParams={searchParams} />
				</Suspense>
			</div>
		</div>
	);
}
