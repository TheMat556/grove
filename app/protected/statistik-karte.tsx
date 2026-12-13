"use client";

import { TreePine } from "lucide-react";
import { Fragment, useId, useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { ZeitraumWahl } from "@/components/zeitraum-wahl";
import { parseIsoDate } from "@/lib/saison";
import {
	type StatistikTag,
	type StatistikVerkauf,
	taeglicheStatistik,
	type Zeitraum,
} from "@/lib/umsatz";

const kurzDatum = new Intl.DateTimeFormat("de-DE", {
	day: "2-digit",
	month: "2-digit",
});

/** Kompakte Achsen- und Datenlabels (ohne Cent, damit sie nicht kollidieren). */
const euroKurz = new Intl.NumberFormat("de-DE", {
	style: "currency",
	currency: "EUR",
	maximumFractionDigits: 0,
});

/** Achsenraster in Prozent des Diagramms; Beschriftung liegt als HTML darüber. */
const RASTER = { oben: 16, unten: 78, links: 5, rechts: 5 } as const;

/** Mindestbreite je Kalendertag in Pixeln; darunter scrollt das Diagramm quer. */
const MIN_TAGESBREITE = 48;

/**
 * Tagesverlauf im gewählten Zeitraum: verkaufte Bäume (linke Achse) und
 * Umsatz (rechte Achse) in einem Diagramm, inklusive Tagen ohne Verkauf.
 * Die Saison-Summen stehen als KPI-Kachel daneben.
 */
export function StatistikKarte({
	verkaeufe,
}: {
	/** Verkäufe der Saison; filtert und aggregiert beim Umschalten im Client. */
	verkaeufe: StatistikVerkauf[];
}) {
	const [zeitraum, setZeitraum] = useState<Zeitraum>("woche");
	const tage = taeglicheStatistik(verkaeufe, zeitraum);
	const leer = tage.every((tag) => tag.baeume === 0 && tag.umsatz === 0);

	return (
		<Card>
			<CardHeader>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div className="flex flex-col gap-1">
						<CardTitle className="flex items-center gap-2">
							<TreePine className="size-4 text-emerald-600 dark:text-emerald-400" />
							Verkaufsstatistik
						</CardTitle>
						<CardDescription>
							Tagesverlauf von verkauften Bäumen und Umsatz.
						</CardDescription>
					</div>
					<ZeitraumWahl wert={zeitraum} onWertChange={setZeitraum} />
				</div>
			</CardHeader>
			<CardContent>
				{leer ? (
					<p className="text-sm text-muted-foreground">
						Keine Verkäufe in diesem Zeitraum.
					</p>
				) : (
					<Diagramm tage={tage} />
				)}
			</CardContent>
		</Card>
	);
}

/**
 * Ein Liniendiagramm mit zwei Achsen: Bäume verkauft (links) und Umsatz
 * (rechts). Linien und Punkte liegen im SVG, alle Beschriftungen als HTML
 * darüber – so bleiben die Schriftgrößen unabhängig von der Diagrammgröße.
 * Ab MIN_TAGESBREITE je Tag wird das Diagramm quer scrollbar statt gestaucht.
 */
function Diagramm({ tage }: { tage: StatistikTag[] }) {
	// Eindeutige IDs für die Verlaufsfüllungen; Doppelpunkte sind in url(#…)
	// nicht zulässig.
	const diagrammId = useId().replaceAll(":", "");

	const { oben, unten, links, rechts: rechtsRand } = RASTER;
	const rechts = 100 - rechtsRand;
	const plotHoehe = unten - oben;
	const plotBreite = rechts - links;

	const maxBaeume = Math.max(...tage.map((tag) => tag.baeume), 1);
	const maxUmsatz = Math.max(...tage.map((tag) => tag.umsatz), 1);

	const x = (index: number) =>
		tage.length === 1
			? (links + rechts) / 2
			: links + (index / (tage.length - 1)) * plotBreite;
	const yBaeume = (wert: number) => unten - (wert / maxBaeume) * plotHoehe;
	const yUmsatz = (wert: number) => unten - (wert / maxUmsatz) * plotHoehe;

	const linieBaeume = tage
		.map((tag, index) => `${x(index)},${yBaeume(tag.baeume)}`)
		.join(" ");
	const linieUmsatz = tage
		.map((tag, index) => `${x(index)},${yUmsatz(tag.umsatz)}`)
		.join(" ");
	// Fläche unter der Linie bis zur Grundlinie.
	const flaecheBaeume = `${x(0)},${unten} ${linieBaeume} ${x(tage.length - 1)},${unten}`;
	const flaecheUmsatz = `${x(0)},${unten} ${linieUmsatz} ${x(tage.length - 1)},${unten}`;

	const ticks = [0, 0.5, 1].map((anteil) => ({
		y: unten - anteil * plotHoehe,
		baeume: Math.round(maxBaeume * anteil),
		umsatz: maxUmsatz * anteil,
	}));

	const achsen = [
		{ x1: links, y1: oben, x2: links, y2: unten },
		{ x1: rechts, y1: oben, x2: rechts, y2: unten },
		{ x1: links, y1: unten, x2: rechts, y2: unten },
	];

	return (
		<div className="overflow-x-auto">
			<div
				role="img"
				aria-label="Tagesverlauf: Bäume verkauft (linke Achse) und Umsatz (rechte Achse)"
				className="relative h-64 w-full sm:h-72"
				style={{ minWidth: `${tage.length * MIN_TAGESBREITE}px` }}
			>
				<svg
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					aria-hidden="true"
					className="absolute inset-0 size-full"
				>
					<defs>
						<linearGradient
							id={`${diagrammId}-baeume`}
							x1="0"
							y1="0"
							x2="0"
							y2="1"
							className="text-emerald-600 dark:text-emerald-400"
						>
							<stop offset="0" stopColor="currentColor" stopOpacity={0.22} />
							<stop offset="1" stopColor="currentColor" stopOpacity={0} />
						</linearGradient>
						<linearGradient
							id={`${diagrammId}-umsatz`}
							x1="0"
							y1="0"
							x2="0"
							y2="1"
							className="text-sky-600 dark:text-sky-400"
						>
							<stop offset="0" stopColor="currentColor" stopOpacity={0.22} />
							<stop offset="1" stopColor="currentColor" stopOpacity={0} />
						</linearGradient>
					</defs>

					{/* Schattierung unter den Linien. */}
					<polygon points={flaecheBaeume} fill={`url(#${diagrammId}-baeume)`} />
					<polygon points={flaecheUmsatz} fill={`url(#${diagrammId}-umsatz)`} />

					{/* Achsen: links Bäume, rechts Umsatz, unten die Tage. */}
					{achsen.map((achse) => (
						<line
							key={`${achse.x1}-${achse.y1}`}
							{...achse}
							className="stroke-border"
							strokeWidth={1}
							vectorEffect="non-scaling-stroke"
						/>
					))}
					{[0.5, 1].map((anteil) => (
						<line
							key={anteil}
							x1={links}
							y1={unten - anteil * plotHoehe}
							x2={rechts}
							y2={unten - anteil * plotHoehe}
							className="stroke-border"
							strokeWidth={1}
							strokeDasharray="4 4"
							vectorEffect="non-scaling-stroke"
						/>
					))}

					<polyline
						points={linieBaeume}
						fill="none"
						strokeWidth={2}
						strokeLinecap="round"
						strokeLinejoin="round"
						className="stroke-emerald-600 dark:stroke-emerald-400"
						vectorEffect="non-scaling-stroke"
					/>
					<polyline
						points={linieUmsatz}
						fill="none"
						strokeWidth={2}
						strokeLinecap="round"
						strokeLinejoin="round"
						className="stroke-sky-600 dark:stroke-sky-400"
						vectorEffect="non-scaling-stroke"
					/>
				</svg>

				{/* Achsentitel und Achsenwerte. */}
				<span
					className="absolute top-0 text-xs font-medium text-emerald-700 dark:text-emerald-400"
					style={{ left: `${links}%` }}
				>
					Bäume
				</span>
				<span
					className="absolute top-0 text-xs font-medium text-sky-700 dark:text-sky-400"
					style={{ right: 0 }}
				>
					Umsatz (€)
				</span>
				{ticks.map((tick) => (
					<Fragment key={tick.y}>
						<span
							className="absolute -translate-y-1/2 pr-1 text-right text-[0.65rem] text-emerald-700 tabular-nums dark:text-emerald-400"
							style={{ left: 0, top: `${tick.y}%`, width: `${links}%` }}
						>
							{tick.baeume}
						</span>
						<span
							className="absolute -translate-y-1/2 text-right whitespace-nowrap text-[0.65rem] text-sky-700 tabular-nums dark:text-sky-400"
							style={{ right: 0, top: `${tick.y}%` }}
						>
							{euroKurz.format(tick.umsatz)}
						</span>
					</Fragment>
				))}

				{/* Tagespunkte, Datenlabels und Datumsbeschriftung. */}
				{tage.map((tag, index) => (
					<Fragment key={tag.datum}>
						<span
							className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-600 dark:bg-emerald-400"
							style={{ left: `${x(index)}%`, top: `${yBaeume(tag.baeume)}%` }}
						/>
						<span
							className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-600 dark:bg-sky-400"
							style={{ left: `${x(index)}%`, top: `${yUmsatz(tag.umsatz)}%` }}
						/>
					</Fragment>
				))}
				{/* Datenlabels über/unter den Punkten; Nulltage zeigen nichts. */}
				{tage.map((tag, index) => (
					<Fragment key={`label-${tag.datum}`}>
						{tag.baeume > 0 && (
							<span
								className="absolute -translate-x-1/2 -translate-y-full rounded-sm bg-card/80 px-0.5 text-[0.65rem] leading-none font-medium text-emerald-700 tabular-nums dark:text-emerald-400"
								style={{
									left: `${x(index)}%`,
									top: `calc(${yBaeume(tag.baeume)}% - 4px)`,
								}}
							>
								{tag.baeume}
							</span>
						)}
						{tag.umsatz > 0 && (
							<span
								className="absolute -translate-x-1/2 rounded-sm bg-card/80 px-0.5 text-[0.65rem] leading-none font-medium text-sky-700 tabular-nums dark:text-sky-400"
								style={{
									left: `${x(index)}%`,
									top: `calc(${yUmsatz(tag.umsatz)}% + 6px)`,
								}}
							>
								{euroKurz.format(tag.umsatz)}
							</span>
						)}
					</Fragment>
				))}
				{tage.map((tag, index) => (
					<span
						key={`datum-${tag.datum}`}
						className="absolute top-[92%] text-[0.65rem] text-muted-foreground tabular-nums"
						style={{
							left: `${x(index)}%`,
							transform:
								index === 0
									? "translateX(0)"
									: index === tage.length - 1
										? "translateX(-100%)"
										: "translateX(-50%)",
						}}
					>
						{kurzDatum.format(parseIsoDate(tag.datum)!)}
					</span>
				))}
			</div>
		</div>
	);
}
