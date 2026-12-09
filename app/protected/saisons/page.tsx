import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { FilterLeiste } from "../_crud/filter-leiste";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { SeitenKopf } from "../_crud/seiten-kopf";
import { SaisonDialog } from "./saison-dialog";
import { SaisonsFilter, SaisonsList } from "./saisons-list";

export default function SaisonsPage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<SeitenKopf
				titel="Saisons"
				beschreibung="Saisons anlegen und bearbeiten. Aktiv ist die Saison, in deren Zeitraum heute liegt."
				aktion={
					<NurBearbeiter>
						<SaisonDialog
							mode="create"
							trigger={
								<Button
									size="lg"
									aria-label="Saison anlegen"
									className="shrink-0"
								>
									<Plus />
									<span className="hidden sm:inline">Saison anlegen</span>
								</Button>
							}
						/>
					</NurBearbeiter>
				}
			/>

			<div className="flex flex-col gap-3">
				<FilterLeiste>
					<SaisonsFilter searchParams={searchParams} />
				</FilterLeiste>
				<Suspense fallback={<LadeSpinner />}>
					<SaisonsList searchParams={searchParams} />
				</Suspense>
			</div>
		</div>
	);
}
