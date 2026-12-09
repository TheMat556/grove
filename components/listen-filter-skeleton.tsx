import { Skeleton } from "@/components/ui/skeleton";

/**
 * Platzhalter der Filterleiste über der Tabelle, solange die Daten für
 * Suchfeld und Filter laden. Gleiche Maße wie ListenFilter, damit die Leiste
 * beim Nachladen nicht springt.
 */
export function ListenFilterSkeleton() {
	return (
		<div className="flex w-full min-w-0 items-center justify-end gap-2">
			<Skeleton className="mr-auto hidden h-4 w-16 rounded sm:block" />
			<Skeleton className="h-9 min-w-0 flex-1 rounded-lg sm:w-64 sm:flex-none" />
			<Skeleton className="h-9 w-20 shrink-0 rounded-lg" />
		</div>
	);
}
