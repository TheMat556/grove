import { Skeleton } from "@/components/ui/skeleton";

/**
 * Platzhalter der Filterleiste in der Kopfzeile, solange die Daten für
 * Suchfeld und Filter laden. Gleiche Maße wie ListenFilter, damit der
 * Kopfbereich beim Nachladen nicht springt.
 */
export function ListenFilterSkeleton() {
	return (
		<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:w-auto sm:flex-none">
			<Skeleton className="h-9 min-w-0 flex-1 rounded-lg sm:w-64" />
			<Skeleton className="h-9 w-20 rounded-lg" />
			<Skeleton className="hidden h-4 w-14 sm:block" />
		</div>
	);
}
