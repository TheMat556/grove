import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { SaisonDialog } from "./saison-dialog";
import { SaisonsFilter, SaisonsList } from "./saisons-list";

export default function SaisonsPage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="font-bold text-2xl">Saisons</h1>
					<p className="text-sm text-muted-foreground">
						Saisons anlegen und bearbeiten. Aktiv ist die Saison, in deren
						Zeitraum heute liegt.
					</p>
				</div>

				<div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 xl:w-auto xl:flex-nowrap">
					<Suspense fallback={<ListenFilterSkeleton />}>
						<SaisonsFilter searchParams={searchParams} />
					</Suspense>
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
				</div>
			</div>

			<Suspense fallback={<LadeSpinner />}>
				<SaisonsList searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
