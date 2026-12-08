import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { getEinstellungen } from "@/lib/data/einstellungen";
import { darfBearbeiten } from "@/lib/data/session";
import { EinstellungenForm } from "./einstellungen-form";

export default function EinstellungenPage() {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<div className="flex flex-col gap-1">
				<h1 className="font-bold text-2xl">Einstellungen</h1>
				<p className="text-sm text-muted-foreground">
					Globale Betriebseinstellungen. Die SMS-Erinnerung geht an die
					Telefonnummer des Kunden einer offenen Lieferung.
				</p>
			</div>

			<Suspense fallback={<LadeSpinner />}>
				<EinstellungenInhalt />
			</Suspense>
		</div>
	);
}

async function EinstellungenInhalt() {
	const [einstellungen, kannBearbeiten] = await Promise.all([
		getEinstellungen(),
		darfBearbeiten(),
	]);

	return (
		<>
			{kannBearbeiten ? (
				<EinstellungenForm einstellungen={einstellungen} />
			) : (
				<p className="text-sm text-muted-foreground">
					Nur lesend – Änderungen erfordern ein Mitarbeiter- oder Admin-Konto.
				</p>
			)}
			<p className="text-sm text-muted-foreground">
				Hinweis: Der SMS-Versand selbst ist noch nicht angebunden (Provider
				folgt). Die Einstellungen legen jetzt schon fest, wann er ausgelöst
				wird.
			</p>
		</>
	);
}
