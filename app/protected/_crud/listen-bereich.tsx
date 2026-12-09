import { type ReactNode, Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { FilterLeiste } from "./filter-leiste";

/**
 * Gemeinsames Gerüst der Verwaltungsseiten ohne Saison-Auswahl:
 * Filterleiste über der Liste, darunter die Liste mit Lade-Platzhalter.
 */
export function ListenBereich({
	filter,
	children,
}: {
	filter: ReactNode;
	children: ReactNode;
}) {
	return (
		<div className="flex flex-col gap-3">
			<FilterLeiste>{filter}</FilterLeiste>
			<Suspense fallback={<LadeSpinner />}>{children}</Suspense>
		</div>
	);
}
