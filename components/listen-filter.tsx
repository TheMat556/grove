"use client";

import { ListFilter, RotateCcw, Search, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuCheckboxItem,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
	anzahlFilter,
	type FilterDefinition,
	istFilterAktiv,
	listeUrl,
	schalteFilter,
} from "@/lib/filter";
import { cn } from "@/lib/utils";

/** Vergleichsschlüssel eines Filterzustands; die Werte-Reihenfolge ist egal. */
const filterSchluessel = (filter: Record<string, string[]>) =>
	JSON.stringify(
		Object.entries(filter)
			.filter(([, werte]) => werte.length > 0)
			.map(([key, werte]) => [key, [...werte].sort()]),
	);

/** Vergleicht zwei Filterzustände; leere Gruppen zählen als nicht gesetzt. */
const filterGleich = (
	a: Record<string, string[]>,
	b: Record<string, string[]>,
) => filterSchluessel(a) === filterSchluessel(b);

export type ListenFilterProps = {
	/** Aktueller Suchbegriff aus der URL. */
	q: string;
	platzhalter: string;
	definitionen: FilterDefinition[];
	/** Aktive Werte je Filtergruppe. */
	aktiv: Record<string, string[]>;
	/** Zeilen nach dem Filtern. */
	treffer: number;
	/** Zeilen vor dem Filtern. */
	gesamt: number;
	/** Übrige Query-Parameter, die beim Filtern erhalten bleiben. */
	weitereParams?: Record<string, string>;
	className?: string;
};

/**
 * Suchfeld + Filter-Dropdown für Listen-Seiten. Schreibt Suche und Filter in
 * die URL, damit der Server filtern kann und der Zustand teilbar bleibt.
 */
export function ListenFilter({
	q,
	platzhalter,
	definitionen,
	aktiv,
	treffer,
	gesamt,
	weitereParams,
	className,
}: ListenFilterProps) {
	const router = useRouter();
	const pathname = usePathname();
	const [pending, startTransition] = useTransition();
	const [wert, setWert] = useState(q);
	// Angeforderte Filter lokal halten: schnelles Mehrfachauswählen darf nicht
	// auf den noch alten `aktiv`-Prop der laufenden Server-Navigation warten.
	const [filter, setFilter] = useState(aktiv);
	const letzteFilter = useRef(aktiv);
	const filterRef = useRef(aktiv);
	// Im Render aktuell halten: das entprellte Timer-Callback liest den
	// neuesten Filterstand, ohne dafür einen eigenen Effekt zu brauchen.
	filterRef.current = filter;
	// Zuletzt an die URL gesendeter Wert: verhindert, dass eine späte
	// Server-Antwort den Cursor beim Weitertippen zurückspringt.
	const gesendet = useRef(q);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	// Externe Filteränderungen (Zurücksetzen, Zurück-Navigation) übernehmen,
	// aber während unserer eigenen Navigation die neuere lokale Auswahl behalten.
	useEffect(() => {
		if (pending) return;
		if (filterGleich(aktiv, letzteFilter.current)) return;
		letzteFilter.current = aktiv;
		setFilter(aktiv);
	}, [aktiv, pending]);

	useEffect(() => {
		return () => clearTimeout(timer.current);
	}, []);

	useEffect(() => {
		if (q !== gesendet.current) {
			// Externes q (z. B. Zurück-Navigation): eine noch offene, getippte
			// Suche darf den neuen Wert nicht gleich wieder überschreiben.
			clearTimeout(timer.current);
			gesendet.current = q;
			setWert(q);
		}
	}, [q]);

	const navigiere = useCallback(
		(naechsterWert: string, naechsteFilter: Record<string, string[]>) => {
			const ziel = listeUrl(
				pathname,
				naechsterWert,
				naechsteFilter,
				weitereParams,
			);
			gesendet.current = naechsterWert.trim();
			letzteFilter.current = naechsteFilter;
			startTransition(() => router.replace(ziel, { scroll: false }));
		},
		[pathname, router, weitereParams],
	);

	const tippen = (neuerWert: string) => {
		setWert(neuerWert);
		clearTimeout(timer.current);
		timer.current = setTimeout(
			() => navigiere(neuerWert, filterRef.current),
			300,
		);
	};

	const sucheLeeren = () => {
		clearTimeout(timer.current);
		setWert("");
		navigiere("", filterRef.current);
	};

	const umschalten = (key: string, wertEintrag: string) => {
		clearTimeout(timer.current);
		const naechste = schalteFilter(filter, key, wertEintrag);
		setFilter(naechste);
		navigiere(wert, naechste);
	};

	const zuruecksetzen = () => {
		clearTimeout(timer.current);
		const leer = Object.fromEntries(
			definitionen.map((definition) => [definition.key, []]),
		);
		setFilter(leer);
		navigiere(wert, leer);
	};

	const aktiveFilter = anzahlFilter(filter);
	const gefiltert = aktiveFilter > 0 || wert.trim() !== "";

	return (
		<div
			className={cn(
				"flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:w-auto sm:flex-none",
				className,
			)}
		>
			<form
				aria-label="Suchen"
				className="relative min-w-0 flex-1 sm:w-64 sm:flex-none"
				onSubmit={(event) => {
					event.preventDefault();
					clearTimeout(timer.current);
					navigiere(wert, filter);
				}}
			>
				<Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
				<Input
					type="text"
					value={wert}
					onChange={(event) => tippen(event.target.value)}
					placeholder={platzhalter}
					aria-label={platzhalter}
					className="h-9 pr-8 pl-8"
				/>
				{wert !== "" && (
					<button
						type="button"
						onClick={sucheLeeren}
						aria-label="Suche leeren"
						className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
					>
						<X className="size-3.5" />
					</button>
				)}
			</form>

			{definitionen.length > 0 && (
				<DropdownMenu>
					<DropdownMenuTrigger render={<Button variant="outline" size="lg" />}>
						<ListFilter />
						Filter
						{aktiveFilter > 0 && (
							<Badge variant="secondary" className="ml-0.5">
								{aktiveFilter}
							</Badge>
						)}
					</DropdownMenuTrigger>
					<DropdownMenuContent align="start" className="w-56">
						{definitionen.map((definition, index) => (
							<DropdownMenuGroup key={definition.key}>
								{index > 0 && <DropdownMenuSeparator />}
								<DropdownMenuLabel>{definition.label}</DropdownMenuLabel>
								{definition.optionen.map((option) => (
									<DropdownMenuCheckboxItem
										key={option.value}
										checked={istFilterAktiv(
											filter,
											definition.key,
											option.value,
										)}
										closeOnClick={false}
										onCheckedChange={() =>
											umschalten(definition.key, option.value)
										}
									>
										<span className="flex-1">{option.label}</span>
										{option.anzahl !== undefined && (
											<span className="text-xs text-muted-foreground">
												{option.anzahl}
											</span>
										)}
									</DropdownMenuCheckboxItem>
								))}
							</DropdownMenuGroup>
						))}
						<DropdownMenuSeparator />
						<DropdownMenuItem
							onClick={zuruecksetzen}
							disabled={aktiveFilter === 0}
						>
							<RotateCcw />
							Filter zurücksetzen
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			)}

			<span
				aria-live="polite"
				className={cn(
					"hidden text-sm whitespace-nowrap text-muted-foreground sm:inline",
					pending && "opacity-60",
				)}
			>
				{gefiltert
					? `${treffer} von ${gesamt}`
					: `${gesamt} ${gesamt === 1 ? "Eintrag" : "Einträge"}`}
			</span>
		</div>
	);
}
