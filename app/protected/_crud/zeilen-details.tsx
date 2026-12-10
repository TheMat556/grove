import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Tabellenspalte, die auf dem Handy in die Sekundärzeile der ersten Spalte
 * wandert: `className={nurAbSm}` an `<TableHead>` und `<TableCell>`.
 */
export const nurAbSm = "hidden sm:table-cell";

/**
 * Sekundärinformation unter der Hauptinformation einer Tabellenzeile.
 * Auf dem Handy sichtbar (dort gibt es keine eigene Spalte dafür), ab `sm`
 * stehen die Werte in ihren Spalten und diese Zeile entfällt.
 */
export function ZeilenDetails({
	items,
	className,
}: {
	items: ReactNode[];
	className?: string;
}) {
	const sichtbar = items.filter(Boolean);
	if (sichtbar.length === 0) return null;

	return (
		<span
			data-slot="zeilen-details"
			className={cn(
				"mt-0.5 block text-xs font-normal whitespace-normal text-muted-foreground sm:hidden",
				className,
			)}
		>
			{sichtbar.map((item, index) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: feste Anzeigereihenfolge, keine Umsortierung
				<Fragment key={index}>
					{index > 0 && <span aria-hidden>{"\u00a0·\u00a0"}</span>}
					{item}
				</Fragment>
			))}
		</span>
	);
}
