import type { ReactNode } from "react";

type SeitenKopfProps = {
	titel: string;
	beschreibung: ReactNode;
	/** Anlegen-Aktion rechts neben dem Titel (Suche/Filter stehen über der Liste). */
	aktion?: ReactNode;
};

/**
 * Kopfzeile der Verwaltungsseiten: Titel mit rechtsbündiger Aktion auf einer
 * Zeile, darunter die Beschreibung über die volle Breite.
 */
export function SeitenKopf({ titel, beschreibung, aktion }: SeitenKopfProps) {
	return (
		<div className="flex flex-col gap-1">
			<div className="flex items-center justify-between gap-4">
				<h1 className="min-w-0 font-bold text-2xl">{titel}</h1>
				{aktion ? (
					<div className="flex shrink-0 items-center gap-2">{aktion}</div>
				) : null}
			</div>
			<p className="text-sm text-muted-foreground">{beschreibung}</p>
		</div>
	);
}
