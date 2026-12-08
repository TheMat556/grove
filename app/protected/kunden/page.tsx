import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { KundeDialog } from "./kunde-dialog";
import { KundenFilter, KundenList } from "./kunden-list";

/** Kunden-Seite: Kopfzeile mit Anlegen-Dialog, darunter die Kundenliste. */
export default function KundenPage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<div className="flex flex-col gap-1">
					<h1 className="font-bold text-2xl">Kunden</h1>
					<p className="text-sm text-muted-foreground">
						Kunden mit Kontaktdaten anlegen und bearbeiten.
					</p>
				</div>

				<div className="flex w-full min-w-0 items-center justify-end gap-2 sm:w-auto">
					<Suspense fallback={<ListenFilterSkeleton />}>
						<KundenFilter searchParams={searchParams} />
					</Suspense>
					<Suspense fallback={null}>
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
					</Suspense>
				</div>
			</div>

			<Suspense fallback={<LadeSpinner />}>
				<KundenList searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
