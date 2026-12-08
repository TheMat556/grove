import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { paramWert, type SuchParams } from "@/lib/filter";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { SeitenKopf } from "../_crud/seiten-kopf";
import { ProduktDialog } from "./produkt-dialog";
import { ProdukteFilter, ProdukteList } from "./produkte-list";

async function ErrorBanner({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const error = paramWert((await searchParams).error);
	if (!error) return null;

	return (
		<Alert variant="destructive">
			<AlertDescription>{error}</AlertDescription>
		</Alert>
	);
}

/** Produkte-Seite: Kopfzeile mit Anlegen-Dialog, darunter die Produktliste. */
export default function ProduktePage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<SeitenKopf
				titel="Produkte"
				beschreibung="Produkte mit Art und Größe anlegen und bearbeiten."
			>
				<Suspense fallback={<ListenFilterSkeleton />}>
					<ProdukteFilter searchParams={searchParams} />
				</Suspense>
				<NurBearbeiter>
					<ProduktDialog
						mode="create"
						trigger={
							<Button
								size="lg"
								aria-label="Produkt anlegen"
								className="shrink-0"
							>
								<Plus />
								<span className="hidden sm:inline">Produkt anlegen</span>
							</Button>
						}
					/>
				</NurBearbeiter>
			</SeitenKopf>

			<Suspense fallback={null}>
				<ErrorBanner searchParams={searchParams} />
			</Suspense>

			<Suspense fallback={<LadeSpinner />}>
				<ProdukteList searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
