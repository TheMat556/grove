import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { FilterLeiste } from "../_crud/filter-leiste";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { SeitenKopf } from "../_crud/seiten-kopf";
import { StaendeFilter, StaendeList } from "./staende-list";
import { StandDialog } from "./stand-dialog";

export default function StaendePage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<SeitenKopf
				titel="Stände"
				beschreibung="Stände mit ihrem Standort anlegen und bearbeiten."
				aktion={
					<NurBearbeiter>
						<StandDialog
							mode="create"
							trigger={
								<Button
									size="lg"
									aria-label="Stand anlegen"
									className="shrink-0"
								>
									<Plus />
									<span className="hidden sm:inline">Stand anlegen</span>
								</Button>
							}
						/>
					</NurBearbeiter>
				}
			/>

			<div className="flex flex-col gap-3">
				<FilterLeiste>
					<StaendeFilter searchParams={searchParams} />
				</FilterLeiste>
				<Suspense fallback={<LadeSpinner />}>
					<StaendeList searchParams={searchParams} />
				</Suspense>
			</div>
		</div>
	);
}
