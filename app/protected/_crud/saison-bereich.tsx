import type { ReactNode } from "react";

type SaisonBereichProps = {
	titel: string;
	beschreibung: string;
	saisonName?: string;
	/** false, solange Saison, Stand/Produkt/Kunde für die Seite fehlen. */
	bereit: boolean;
	/** Hinweis, der bei !bereit statt der Liste steht. */
	hinweis: string;
	/** Suchfeld/Filter in der Kopfzeile (nur bei bereit gerendert). */
	filter?: ReactNode;
	/** Anlegen-Dialog in der Kopfzeile (nur bei bereit gerendert). */
	aktion?: ReactNode;
	children: ReactNode;
};

/**
 * Gemeinsames Seitengerüst der Saison-Ansichten: Kopfzeile mit Saisonname,
 * Anlegen-Aktion und Hinweis-Gate. Die Seite liefert nur Daten, Aktion und Liste.
 */
export function SaisonBereich({
	titel,
	beschreibung,
	saisonName,
	bereit,
	hinweis,
	filter,
	aktion,
	children,
}: SaisonBereichProps) {
	return (
		<div className="flex w-full flex-1 flex-col gap-6">
			<div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="font-bold text-2xl">{titel}</h1>
					<p className="text-sm text-muted-foreground">
						{beschreibung}
						{saisonName ? ` Ausgewählte Saison: ${saisonName}` : ""}
					</p>
				</div>
				{bereit && (filter || aktion) && (
					<div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 xl:w-auto xl:flex-nowrap">
						{filter}
						{aktion}
					</div>
				)}
			</div>

			{bereit ? (
				children
			) : (
				<p className="text-sm text-muted-foreground">{hinweis}</p>
			)}
		</div>
	);
}
