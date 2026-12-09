"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	PRO_SEITE_PARAM,
	SEITE_PARAM,
	SEITENGROESSEN,
	type Seitenteil,
	STANDARD_SEITENGROESSE,
} from "@/lib/filter";

/** Ausschnitt der Liste: geklemmte Seitennummer, Größe und Gesamtzahl. */
export type TabellenFussProps = { ausschnitt: Seitenteil<unknown> };

const SEITENGROESSEN_OPTIONEN = SEITENGROESSEN.map((zahl) => ({
	value: String(zahl),
	label: String(zahl),
}));

/**
 * Fußzeile der Listen-Tabellen: Auswahl der Einträge pro Seite, Anzeigebereich
 * und Blättern. Schreibt `seite`/`pro-seite` in die URL, der Server schneidet
 * die Seite aus – Standardwerte bleiben aus der URL.
 */
export function TabellenFuss({ ausschnitt }: TabellenFussProps) {
	const { seite, seiten, proSeite, gesamt } = ausschnitt;
	const router = useRouter();
	const pfad = usePathname();
	const params = useSearchParams();

	function url(seiteWert: number, groesseWert = proSeite) {
		const neu = new URLSearchParams(params.toString());
		if (seiteWert > 1) neu.set(SEITE_PARAM, String(seiteWert));
		else neu.delete(SEITE_PARAM);
		if (groesseWert !== STANDARD_SEITENGROESSE) {
			neu.set(PRO_SEITE_PARAM, String(groesseWert));
		} else {
			neu.delete(PRO_SEITE_PARAM);
		}
		const query = neu.toString();
		return query ? `${pfad}?${query}` : pfad;
	}

	function waehleGroesse(wert: string | null) {
		if (!wert) return;
		// Neue Seitengröße beginnt wieder bei der ersten Seite.
		router.replace(url(1, Number(wert)));
	}

	const von = (seite - 1) * proSeite + 1;
	const bis = Math.min(von + proSeite - 1, gesamt);

	return (
		<div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t px-2 py-2">
			<div className="flex min-w-0 items-center gap-2">
				<Select
					items={SEITENGROESSEN_OPTIONEN}
					value={String(proSeite)}
					onValueChange={waehleGroesse}
				>
					<SelectTrigger
						aria-label="Einträge pro Seite"
						className="w-20 shrink-0"
					>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{SEITENGROESSEN_OPTIONEN.map((option) => (
							<SelectItem key={option.value} value={option.value}>
								{option.label}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				{/* Mobil kurze Form, damit Bereich und Blättern in eine Zeile passen. */}
				<span className="truncate text-sm text-muted-foreground">
					{von}–{bis} von {gesamt}
					<span className="hidden sm:inline"> Einträgen</span>
				</span>
			</div>

			<div className="flex items-center gap-2">
				<Button
					variant="outline"
					size="icon-sm"
					aria-label="Vorherige Seite"
					disabled={seite <= 1}
					onClick={() => router.replace(url(seite - 1))}
				>
					<ChevronLeft />
				</Button>
				<span className="text-sm whitespace-nowrap text-muted-foreground">
					<span className="sm:hidden">
						{seite}/{seiten}
					</span>
					<span className="hidden sm:inline">
						Seite {seite} von {seiten}
					</span>
				</span>
				<Button
					variant="outline"
					size="icon-sm"
					aria-label="Nächste Seite"
					disabled={seite >= seiten}
					onClick={() => router.replace(url(seite + 1))}
				>
					<ChevronRight />
				</Button>
			</div>
		</div>
	);
}
