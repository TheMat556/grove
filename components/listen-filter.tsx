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
	listeUrl,
	schalteFilter,
} from "@/lib/filter";
import { cn } from "@/lib/utils";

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
	// Zuletzt an die URL gesendeter Wert: verhindert, dass eine späte
	// Server-Antwort den Cursor beim Weitertippen zurückspringt.
	const gesendet = useRef(q);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

	useEffect(() => {
		return () => clearTimeout(timer.current);
	}, []);

	useEffect(() => {
		if (q !== gesendet.current) {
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
			startTransition(() => router.replace(ziel, { scroll: false }));
		},
		[pathname, router, weitereParams],
	);

	const tippen = (neuerWert: string) => {
		setWert(neuerWert);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => navigiere(neuerWert, aktiv), 300);
	};

	const sucheLeeren = () => {
		clearTimeout(timer.current);
		setWert("");
		navigiere("", aktiv);
	};

	const umschalten = (key: string, wertEintrag: string) => {
		clearTimeout(timer.current);
		navigiere(wert, schalteFilter(aktiv, key, wertEintrag));
	};

	const zuruecksetzen = () => {
		clearTimeout(timer.current);
		navigiere(
			wert,
			Object.fromEntries(
				definitionen.map((definition) => [definition.key, []]),
			),
		);
	};

	const aktiveFilter = anzahlFilter(aktiv);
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
					navigiere(wert, aktiv);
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
										checked={
											aktiv[definition.key]?.includes(option.value) ?? false
										}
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
