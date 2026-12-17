"use client";

import { Package } from "lucide-react";
import { useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { ZeitraumWahl } from "@/components/zeitraum-wahl";
import {
	anzahlProProdukt,
	type ProduktAnzahlVerkauf,
} from "@/lib/produkt-anzahl";
import type { Zeitraum } from "@/lib/umsatz";

/** Verkaufte Stückzahl je Produkt mit Zeitraum-Filter. */
export function AnzahlProProduktCard({
	verkaeufe,
}: {
	/** Verkäufe der Saison; aggregiert wird bei jeder Filterwahl im Client. */
	verkaeufe: ProduktAnzahlVerkauf[];
}) {
	const [zeitraum, setZeitraum] = useState<Zeitraum>("woche");
	const zeilen = anzahlProProdukt(verkaeufe, zeitraum);
	const gesamt = zeilen.reduce((summe, zeile) => summe + zeile.anzahl, 0);
	const max = Math.max(...zeilen.map((zeile) => zeile.anzahl), 1);

	return (
		<Card>
			<CardHeader>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div className="flex flex-col gap-1">
						<CardTitle className="flex items-center gap-2">
							<Package className="size-4 text-amber-600 dark:text-amber-400" />
							Anzahl pro Produkt
						</CardTitle>
						<CardDescription>
							{zeilen.length === 0
								? "Keine Verkäufe in diesem Zeitraum."
								: `Gesamt: ${gesamt} Stück`}
						</CardDescription>
					</div>
					<ZeitraumWahl wert={zeitraum} onWertChange={setZeitraum} />
				</div>
			</CardHeader>
			<CardContent>
				{zeilen.length === 0 ? null : (
					<ul className="flex items-stretch gap-3 overflow-x-auto">
						{zeilen.map((zeile) => (
							<li
								key={zeile.produktId}
								className="flex min-w-16 flex-1 flex-col items-center gap-2"
							>
								<span className="text-xs font-medium tabular-nums">
									{zeile.anzahl}
								</span>
								<div className="flex h-44 w-full items-end justify-center">
									<div
										className="w-full max-w-14 rounded-t-md bg-amber-600 dark:bg-amber-400"
										style={{ height: `${(zeile.anzahl / max) * 100}%` }}
									/>
								</div>
								<span
									className="line-clamp-2 w-full text-center text-xs leading-4 text-muted-foreground"
									title={zeile.produkt}
								>
									{zeile.produkt}
								</span>
							</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}
