"use client";

import { CalendarIcon } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "@/components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";
import { formatIsoDatum, toIsoDate } from "@/lib/saison";
import {
	UMSATZ_ZEITRAEUME,
	type UmsatzZeitraum,
	type Zeitraum,
	zeitraumGrenzen,
} from "@/lib/umsatz";

/** Select-Wert für den freien Zeitraum; die Vorlagen behalten ihre Werte. */
const FREI = "frei";

const ZEITRAUM_OPTIONEN = [
	...UMSATZ_ZEITRAEUME,
	{ value: FREI, label: "Benutzerdefiniert" },
];

/**
 * Zeitraum-Auswahl der Dashboard-Karten: feste Vorlagen (Heute, letzte Woche,
 * ganze Saison) plus ein frei wählbarer Bereich mit Von-/Bis-Datum.
 */
export function ZeitraumWahl({
	wert,
	onWertChange,
}: {
	wert: Zeitraum;
	onWertChange: (wert: Zeitraum) => void;
}) {
	const id = useId();
	const bereich = typeof wert === "object" ? wert : null;
	const [offen, setOffen] = useState(false);
	const [von, setVon] = useState(bereich?.von ?? "");
	const [bis, setBis] = useState(bereich?.bis ?? "");

	const gueltig = von !== "" && bis !== "" && von <= bis;

	const waehle = (naechster: string) => {
		if (naechster !== FREI) {
			setOffen(false);
			onWertChange(naechster as UmsatzZeitraum);
			return;
		}

		// Der freie Zeitraum startet mit der letzten Woche als Vorschlag; die
		// Daten lassen sich im Popover direkt anpassen.
		const bisHeute = toIsoDate(new Date());
		const start = zeitraumGrenzen("woche", bisHeute).von ?? bisHeute;
		setVon(start);
		setBis(bisHeute);
		onWertChange({ von: start, bis: bisHeute });
		setOffen(true);
	};

	const uebernehmen = () => {
		if (!gueltig) return;
		onWertChange({ von, bis });
		setOffen(false);
	};

	const oeffne = (naechsterOffen: boolean) => {
		// Beim Öffnen die Felder auf den gültigen Bereich setzen, damit
		// abgebrochene Eingaben beim nächsten Bearbeiten nicht wieder auftauchen.
		if (naechsterOffen && bereich) {
			setVon(bereich.von);
			setBis(bereich.bis);
		}
		setOffen(naechsterOffen);
	};

	return (
		<div className="flex flex-wrap items-center justify-end gap-2">
			<Select
				items={ZEITRAUM_OPTIONEN}
				value={typeof wert === "object" ? FREI : wert}
				onValueChange={(next) => next && waehle(next)}
			>
				<SelectTrigger aria-label="Zeitraum">
					<SelectValue />
				</SelectTrigger>
				<SelectContent align="end">
					{ZEITRAUM_OPTIONEN.map((option) => (
						<SelectItem key={option.value} value={option.value}>
							{option.label}
						</SelectItem>
					))}
				</SelectContent>
			</Select>

			{bereich && (
				<Popover open={offen} onOpenChange={oeffne}>
					<PopoverTrigger
						render={
							<Button
								type="button"
								variant="outline"
								aria-label="Zeitraum bearbeiten"
							/>
						}
					>
						<CalendarIcon />
						{formatIsoDatum(bereich.von)} – {formatIsoDatum(bereich.bis)}
					</PopoverTrigger>
					<PopoverContent align="end">
						<div className="grid gap-2">
							<div className="flex flex-col gap-1">
								<Label htmlFor={`${id}-von`}>Von</Label>
								<Input
									id={`${id}-von`}
									type="date"
									value={von}
									onChange={(event) => setVon(event.target.value)}
								/>
							</div>
							<div className="flex flex-col gap-1">
								<Label htmlFor={`${id}-bis`}>Bis</Label>
								<Input
									id={`${id}-bis`}
									type="date"
									value={bis}
									onChange={(event) => setBis(event.target.value)}
								/>
							</div>
						</div>
						{von !== "" && bis !== "" && von > bis && (
							<p className="text-xs text-destructive">
								Das Ende muss am oder nach dem Anfang liegen.
							</p>
						)}
						<div className="flex justify-end gap-2">
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onClick={() => setOffen(false)}
							>
								Abbrechen
							</Button>
							<Button
								type="button"
								size="sm"
								disabled={!gueltig}
								onClick={uebernehmen}
							>
								Übernehmen
							</Button>
						</div>
					</PopoverContent>
				</Popover>
			)}
		</div>
	);
}
