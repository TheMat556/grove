import { Skeleton } from "@/components/ui/skeleton";

/**
 * Platzhalter der Filterleiste über der Tabelle, solange die Daten für
 * Suchfeld und Filter laden. Gleiche Maße wie ListenFilter, damit die Leiste
 * beim Nachladen nicht springt.
 */
export function ListenFilterSkeleton() {
	return (
		<div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2">
			<Skeleton className="mr-auto h-4 w-16 rounded" />
			<Skeleton className="h-9 w-full rounded-lg sm:w-64" />
			<Skeleton className="h-9 w-20 rounded-lg" />
			<Skeleton className="hidden h-4 w-14 sm:block" />
		</div>
	);
}
