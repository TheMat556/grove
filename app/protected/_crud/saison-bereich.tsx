import type { ReactNode } from "react";
import { FilterLeiste } from "./filter-leiste";
import { SeitenKopf } from "./seiten-kopf";

type SaisonBereichProps = {
	titel: string;
	beschreibung: string;
	saisonName?: string;
	/** false, solange Saison, Stand/Produkt/Kunde für die Seite fehlen. */
	bereit: boolean;
	/** Hinweis, der bei !bereit statt der Liste steht. */
	hinweis: string;
	/** Suchfeld/Filter über der Liste (nur bei bereit gerendert). */
	filter?: ReactNode;
	/** Anlegen-Dialog in der Kopfzeile (nur bei bereit gerendert). */
	aktion?: ReactNode;
	children: ReactNode;
};

/**
 * Gemeinsames Seitengerüst der Saison-Ansichten: Kopfzeile mit Saisonname und
 * Anlegen-Aktion, darunter Hinweis-Gate, Filterleiste und Liste. Die Seite
 * liefert nur Daten, Aktion und Liste.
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
			<SeitenKopf
				titel={titel}
				beschreibung={
					<>
						{beschreibung}
						{saisonName ? ` Ausgewählte Saison: ${saisonName}` : ""}
					</>
				}
				aktion={bereit ? aktion : undefined}
			/>

			{bereit ? (
				<div className="flex flex-col gap-3">
					{filter ? <FilterLeiste>{filter}</FilterLeiste> : null}
					{children}
				</div>
			) : (
				<p className="text-sm text-muted-foreground">{hinweis}</p>
			)}
		</div>
	);
}
