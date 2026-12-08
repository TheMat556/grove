"use client";

import { Ruler } from "lucide-react";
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

/**
 * Durchschnittlicher Verkaufspreis je Meter Baumhöhe. Der Kopf zeigt die
 * Kennzahl über die ganze Saison, die Tabelle die Verkaufstage des gewählten
 * Zeitraums (Tagesumsatz ÷ Tagesmeter, damit hohe Bäume stärker wiegen).
 */
export function PreisProMeterCard({
	verkaeufe,
}: {
	verkaeufe: PreisProMeterVerkauf[];
}) {
	const [zeitraum, setZeitraum] = useState<UmsatzZeitraum>("woche");
	const saisonTage = preisProMeterProTag(verkaeufe);
	// Der Zeitraum begrenzt nur die Anzeige; die Saison-Kennzahl bleibt vollständig.
	const grenze = zeitraumGrenze(zeitraum);
	const tage = grenze
		? saisonTage.filter((tag) => tag.datum >= grenze)
		: saisonTage;
	const gesamtMeter = saisonTage.reduce((summe, tag) => summe + tag.meter, 0);
	const gesamtUmsatz = saisonTage.reduce((summe, tag) => summe + tag.umsatz, 0);
	const durchschnitt = gesamtMeter > 0 ? gesamtUmsatz / gesamtMeter : 0;

	return (
		<Card>
			<CardHeader>
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div className="flex flex-col gap-1">
						<CardTitle className="flex items-center gap-2">
							<Ruler className="size-4 text-violet-600 dark:text-violet-400" />Ø
							Preis pro Meter
						</CardTitle>
						<CardDescription>
							{saisonTage.length === 0
								? "Keine Baumverkäufe in dieser Saison."
								: `Über die Saison: Ø ${euroFormat.format(durchschnitt)} pro Meter Baumhöhe.`}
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
				{tage.length === 0 ? (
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
								<TableHead className="text-right">Meter</TableHead>
								<TableHead className="text-right">Ø €/m</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{tage.map((tag) => (
								<TableRow key={tag.datum}>
									<TableCell className="whitespace-nowrap">
										{formatIsoDatum(tag.datum)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{tag.baeume}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{meterFormat.format(tag.meter)}
									</TableCell>
									<TableCell className="text-right font-medium tabular-nums">
										{euroFormat.format(tag.preisProMeter)}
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
