import type { ReactNode } from "react";

/** Platzhalter, wenn Suche oder Filter keine Zeilen übrig lassen. */
export function ListeLeer({ children }: { children: ReactNode }) {
	return (
		<p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
			{children}
		</p>
	);
}
