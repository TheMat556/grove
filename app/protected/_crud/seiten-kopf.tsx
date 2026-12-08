import type { ReactNode } from "react";

type SeitenKopfProps = {
	titel: string;
	beschreibung: ReactNode;
	/** Filter und Anlegen-Aktion rechts in der Kopfzeile. */
	children?: ReactNode;
};

/** Kopfzeile der Verwaltungsseiten: Titel, Beschreibung, Filter/Aktion rechts. */
export function SeitenKopf({ titel, beschreibung, children }: SeitenKopfProps) {
	return (
		<div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
			<div className="flex min-w-0 flex-col gap-1">
				<h1 className="font-bold text-2xl">{titel}</h1>
				<p className="text-sm text-muted-foreground">{beschreibung}</p>
			</div>
			{children ? (
				<div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 xl:w-auto xl:flex-nowrap">
					{children}
				</div>
			) : null}
		</div>
	);
}
