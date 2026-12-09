import { type ReactNode, Suspense } from "react";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";

/**
 * Rechtsbündige Such-/Filterleiste direkt über der Liste. Die Suspense-Grenze
 * steckt hier drin, damit die Seiten nur ihr Filter-Element übergeben müssen
 * und beim Nachladen der Leisten-Platzhalter erscheint.
 */
export function FilterLeiste({ children }: { children: ReactNode }) {
	return (
		<div className="flex min-w-0 justify-end">
			<Suspense fallback={<ListenFilterSkeleton />}>{children}</Suspense>
		</div>
	);
}
