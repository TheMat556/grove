import { Ruler } from "lucide-react";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import type { VerkaufMitDetails } from "@/lib/data/verkauf";
import { preisProMeterProTag } from "@/lib/preis-pro-meter";
import { formatIsoDatum } from "@/lib/saison";
import { euroFormat } from "./verkaeufe/format";

const meterFormat = new Intl.NumberFormat("de-DE", {
	minimumFractionDigits: 1,
	maximumFractionDigits: 1,
});

/**
 * Durchschnittlicher Verkaufspreis je Meter Baumhöhe, aufgeschlüsselt nach
 * Verkaufstag (Tagesumsatz ÷ Tagesmeter, damit hohe Bäume stärker wiegen).
 */
export function PreisProMeterCard({
	verkaeufe,
}: {
	verkaeufe: VerkaufMitDetails[];
}) {
	const tage = preisProMeterProTag(verkaeufe);
	const gesamt = tage.reduce(
		(summe, tag) => ({
			meter: summe.meter + tag.meter,
			umsatz: summe.umsatz + tag.umsatz,
		}),
		{ meter: 0, umsatz: 0 },
	);
	const durchschnitt = gesamt.meter > 0 ? gesamt.umsatz / gesamt.meter : 0;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<Ruler className="size-4 text-violet-600 dark:text-violet-400" />Ø
					Preis pro Meter
				</CardTitle>
				<CardDescription>
					{tage.length === 0
						? "Keine Baumverkäufe in dieser Saison."
						: `Pro Verkaufstag – über die Saison: ${euroFormat.format(durchschnitt)} pro Meter Baumhöhe.`}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{tage.length === 0 ? null : (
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
