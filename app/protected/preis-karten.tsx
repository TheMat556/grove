"use client";

import { Euro, type LucideIcon, Ruler } from "lucide-react";
import { useState } from "react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	type PreisProMeterTag,
	type PreisProMeterVerkauf,
	preisProMeterProTag,
} from "@/lib/preis-pro-meter";
import { formatIsoDatum } from "@/lib/saison";
import {
	UMSATZ_ZEITRAEUME,
	type UmsatzZeitraum,
	zeitraumGrenze,
} from "@/lib/umsatz";
import { euroFormat } from "./verkaeufe/format";

const meterFormat = new Intl.NumberFormat("de-DE", {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1,
});

/** „an 1 Verkaufstag“ / „an 7 Verkaufstagen“. */
function verkaufstageText(anzahl: number) {
	return anzahl === 1 ? "an 1 Verkaufstag" : `an ${anzahl} Verkaufstagen`;
}

type Metrik = "meter" | "baum";

type PreisMetrik = {
	icon: LucideIcon;
	/** inkl. `size-4`, passend zur CardTitle-Zeile. */
	iconKlasse: string;
	titel: string;
	/** Beschreibung der Saison-Kennzahl. */
	beschreibung: (durchschnitt: number, verkaufstage: number) => string;
	/** Nenner der Saison-Kennzahl: Ø-Umsatz ÷ Summe dieses Tagfeldes. */
	nenner: "meter" | "baeume";
	/** Zähler der Saison-Kennzahl: Umsatz des jeweiligen Nenners. */
	zaehler: (tag: PreisProMeterTag) => number;
	/** Zeigt nur Tage mit Messwert (Meter-Karte: ohne Meter kein Meterpreis). */
	filter?: (tag: PreisProMeterTag) => boolean;
	/** Spalte zwischen „Bäume“ und der Ø-Spalte; entfällt bei null. */
	extraKopf: string | null;
	extraWert: ((tag: PreisProMeterTag) => string) | null;
	/** Kopfzeile und Tageswert der Ø-Spalte. */
	kopf: string;
	wert: (tag: PreisProMeterTag) => string;
};

/** Was die Karten „Ø Preis pro Meter/Baum“ außer dem Ø-Nenner unterscheidet. */
const METRIKEN: Record<Metrik, PreisMetrik> = {
	meter: {
		icon: Ruler,
		iconKlasse: "size-4 text-violet-600 dark:text-violet-400",
		titel: "Ø Preis pro Meter",
		beschreibung: (durchschnitt) =>
			`Über die Saison: Ø ${euroFormat.format(durchschnitt)} pro Meter Baumhöhe.`,
		nenner: "meter",
		zaehler: (tag) => tag.preisProMeter * tag.meter,
		filter: (tag) => tag.meter > 0,
		extraKopf: "Meter",
		extraWert: (tag) => meterFormat.format(tag.meter),
		kopf: "Ø €/m",
		wert: (tag) => euroFormat.format(tag.preisProMeter),
	},
	baum: {
		icon: Euro,
		iconKlasse: "size-4 text-sky-600 dark:text-sky-400",
		titel: "Ø Preis pro Baum",
		beschreibung: (durchschnitt, verkaufstage) =>
			`Über die Saison: Ø ${euroFormat.format(durchschnitt)} pro Baum ${verkaufstageText(verkaufstage)}.`,
		nenner: "baeume",
		zaehler: (tag) => tag.umsatz,
		extraKopf: null,
		extraWert: null,
		kopf: "Ø €/Baum",
		wert: (tag) => euroFormat.format(tag.preisProBaum),
	},
};

/**
 * Tagesauswertung der Baumverkäufe: Der Kopf zeigt die Saison-Kennzahl
 * (Ø-Umsatz ÷ Nenner der Metrik), die Tabelle die Verkaufstage des gewählten
 * Zeitraums. Nur Baum-Positionen zählen, Tage ohne verkaufte Bäume entfallen.
 */
function TagespreisCard({
	verkaeufe,
	metrik,
}: {
	verkaeufe: PreisProMeterVerkauf[];
	metrik: Metrik;
}) {
	const config = METRIKEN[metrik];
	const [zeitraum, setZeitraum] = useState<UmsatzZeitraum>("woche");
	const saisonTage = preisProMeterProTag(verkaeufe);
	// Der Zeitraum begrenzt nur die Anzeige; die Saison-Kennzahl bleibt vollständig.
	const grenze = zeitraumGrenze(zeitraum);
	const tage = grenze
		? saisonTage.filter((tag) => tag.datum >= grenze)
		: saisonTage;
	// Die Meter-Karte zeigt nur Tage mit Meter; die Baum-Karte alle Verkaufstage.
	const zeilen = config.filter ? tage.filter(config.filter) : tage;
	const gesamtNenner = saisonTage.reduce(
		(summe, tag) => summe + tag[config.nenner],
		0,
	);
	const gesamtZaehler = saisonTage.reduce(
		(summe, tag) => summe + config.zaehler(tag),
		0,
	);
	const durchschnitt = gesamtNenner > 0 ? gesamtZaehler / gesamtNenner : 0;

	return (
		<Card>
			<CardHeader>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div className="flex flex-col gap-1">
						<CardTitle className="flex items-center gap-2">
							<config.icon className={config.iconKlasse} />
							{config.titel}
						</CardTitle>
						<CardDescription>
							{saisonTage.length === 0
								? "Keine Baumverkäufe in dieser Saison."
								: config.beschreibung(durchschnitt, saisonTage.length)}
						</CardDescription>
					</div>
					<Select
						items={UMSATZ_ZEITRAEUME}
						value={zeitraum}
						onValueChange={(next) =>
							next && setZeitraum(next as UmsatzZeitraum)
						}
					>
						<SelectTrigger aria-label="Zeitraum">
							<SelectValue />
						</SelectTrigger>
						<SelectContent align="end">
							{UMSATZ_ZEITRAEUME.map((option) => (
								<SelectItem key={option.value} value={option.value}>
									{option.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
			</CardHeader>
			<CardContent>
				{zeilen.length === 0 ? (
					saisonTage.length === 0 ? null : (
						<p className="text-sm text-muted-foreground">
							Keine Baumverkäufe in diesem Zeitraum.
						</p>
					)
				) : (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Tag</TableHead>
								<TableHead className="text-right">Bäume</TableHead>
								{config.extraKopf && (
									<TableHead className="text-right">
										{config.extraKopf}
									</TableHead>
								)}
								<TableHead className="text-right">{config.kopf}</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{zeilen.map((tag) => (
								<TableRow key={tag.datum}>
									<TableCell className="whitespace-nowrap">
										{formatIsoDatum(tag.datum)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{tag.baeume}
									</TableCell>
									{config.extraWert && (
										<TableCell className="text-right tabular-nums">
											{config.extraWert(tag)}
										</TableCell>
									)}
									<TableCell className="text-right font-medium tabular-nums">
										{config.wert(tag)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
			</CardContent>
		</Card>
	);
}

/** Durchschnittlicher Verkaufspreis je Meter Baumhöhe; hohe Bäume wiegen stärker. */
export function PreisProMeterCard({
	verkaeufe,
}: {
	verkaeufe: PreisProMeterVerkauf[];
}) {
	return <TagespreisCard verkaeufe={verkaeufe} metrik="meter" />;
}

/** Durchschnittlicher Verkaufspreis je Baum. */
export function PreisProBaumCard({
	verkaeufe,
}: {
	verkaeufe: PreisProMeterVerkauf[];
}) {
	return <TagespreisCard verkaeufe={verkaeufe} metrik="baum" />;
}
