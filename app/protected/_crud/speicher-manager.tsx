"use client";

import { CheckCircle2, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { create } from "zustand";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import {
	type AnfrageArt,
	eintragEntfernen,
	journalBenutzerSetzen,
	journalieren,
	journalLesen,
} from "./anfrage-journal";
import type { EntityFormState, FormAktion } from "./entity-actions";
import { wiederholeAnfrageAction } from "./wiederholen";

type Status = "laeuft" | "erfolgt" | "fehlgeschlagen";

type SpeicherEintrag = {
	schluessel: string;
	/** Meldung für den Erfolgs-Dialog, z. B. "Kunde wurde angelegt." */
	meldung: string;
	status: Status;
	/** Fehlertext für den Fehler-Dialog. */
	nachricht?: string;
	/** true = Validierungsfehler: erneuter Versuch mit denselben Daten sinnlos. */
	endgueltig?: boolean;
};

function erfolgsMeldung(label: string, art: AnfrageArt) {
	return art === "create"
		? `${label} wurde angelegt.`
		: `${label} wurde gespeichert.`;
}

/**
 * Zustand der Hintergrund-Speicherungen. Exportiert für die Tests (Reset
 * zwischen den Läufen); im Produktivcode nur über <SpeicherFeedback/> nutzen.
 */
export const useSpeicherStore = create<{
	eintraege: SpeicherEintrag[];
	hinzufuegen: (eintrag: SpeicherEintrag) => void;
	statusSetzen: (
		schluessel: string,
		status: Status,
		nachricht?: string,
		endgueltig?: boolean,
	) => void;
	abschliessen: (schluessel: string) => void;
}>((set) => ({
	eintraege: [],
	hinzufuegen: (eintrag) =>
		set((state) => ({ eintraege: [...state.eintraege, eintrag] })),
	statusSetzen: (schluessel, status, nachricht, endgueltig) =>
		set((state) => ({
			eintraege: state.eintraege.map((eintrag) =>
				eintrag.schluessel === schluessel
					? { ...eintrag, status, nachricht, endgueltig }
					: eintrag,
			),
		})),
	abschliessen: (schluessel) =>
		set((state) => ({
			eintraege: state.eintraege.filter(
				(eintrag) => eintrag.schluessel !== schluessel,
			),
		})),
}));

/**
 * Läuft je Schlüssel einmal: der Request, der ausgeführt werden soll (im
 * laufenden Tab die Original-Action mit ihrem FormData; beim Replay nach App-
 * Start die Wiederholungs-Action mit den journaisten Feldern). Bewusst
 * außerhalb des Zustands – Action-Referenzen sind nicht serialisierbar.
 */
const laeufe = new Map<string, () => Promise<EntityFormState>>();

/**
 * Reihenfolge je Datensatz: Zwei schnelle Änderungen am selben Datensatz
 * dürfen sich nicht überholen, sonst überschreibt der ältere Snapshot den
 * neueren. Jeder Lauf desselben Ziels wartet auf den vorherigen.
 */
const warteschlange = new Map<string, Promise<unknown>>();

function nacheinander<T>(ziel: string, lauf: () => Promise<T>): Promise<T> {
	const vorher = warteschlange.get(ziel) ?? Promise.resolve();
	const ergebnis = vorher.then(lauf, lauf);
	const ende = ergebnis.then(
		() => undefined,
		() => undefined,
	);
	warteschlange.set(ziel, ende);
	void ende.then(() => {
		if (warteschlange.get(ziel) === ende) warteschlange.delete(ziel);
	});
	return ergebnis;
}

/**
 * Speichert ein (client-seitig bereits geprüftes) Formular im Hintergrund:
 * Der Request wird vor dem Absenden journaliert, damit ein Abbruch (PWA wird
 * geschlossen) beim nächsten Öffnen wiederholt werden kann – der Server
 * überspringt bereits ausgeführte Writes über den $schluessel. Das Ergebnis
 * meldet der <SpeicherFeedback/>-Dialog (im geschützten Layout gemountet).
 *
 * `schluessel`: bereits vom Aufrufer journaliert (useServerForm macht das,
 * damit der Dialog erst nach dauerhaftem Eintrag schließt). Ohne Angabe wird
 * hier journaliert; dann ist der Eintrag ggf. nicht dauerhaft.
 */
export async function speichereAsync(options: {
	action: FormAktion;
	formData: FormData;
	entity: string;
	art: AnfrageArt;
	label: string;
	schluessel?: string;
}): Promise<void> {
	const { action, formData, entity, art, label } = options;
	const schluessel =
		options.schluessel ??
		journalieren(formData, { entity, art, label }).schluessel;

	const id = formData.get("id");
	laeufe.set(schluessel, () =>
		nacheinander(`${entity}:${typeof id === "string" ? id : schluessel}`, () =>
			action({}, formData),
		),
	);
	useSpeicherStore.getState().hinzufuegen({
		schluessel,
		meldung: erfolgsMeldung(label, art),
		status: "laeuft",
	});
	await ausfuehren(schluessel);
}

/** Führt den Lauf eines Schlüssels aus und verarbeitet das Ergebnis. */
async function ausfuehren(schluessel: string): Promise<void> {
	const lauf = laeufe.get(schluessel);
	if (!lauf) return;

	let state: EntityFormState;
	try {
		state = await lauf();
	} catch (e) {
		// Netzwerk-/Verbindungsfehler: Journal-Eintrag bleibt für einen Retry
		// (Knopf im Fehler-Dialog oder automatisch beim nächsten Öffnen).
		useSpeicherStore
			.getState()
			.statusSetzen(
				schluessel,
				"fehlgeschlagen",
				e instanceof Error ? e.message : "Speichern fehlgeschlagen.",
			);
		return;
	}

	if (state.success) {
		// Erfolg: Journal und Lauf aufräumen, Erfolg melden.
		eintragEntfernen(schluessel);
		laeufe.delete(schluessel);
		useSpeicherStore.getState().statusSetzen(schluessel, "erfolgt");
		return;
	}

	// Feldfehler aus der Server-Validierung: mit denselben Daten nicht
	// wiederholbar -> endgültig, auch aus dem Journal.
	const endgueltig = !!state.errors && !state.message;
	if (endgueltig) {
		eintragEntfernen(schluessel);
		laeufe.delete(schluessel);
	}
	useSpeicherStore
		.getState()
		.statusSetzen(
			schluessel,
			"fehlgeschlagen",
			state.message ?? "Bitte Eingaben prüfen.",
			endgueltig,
		);
}

/** Retry aus dem Fehler-Dialog heraus: gleicher Schlüssel, gleiche Daten. */
function wiederholen(schluessel: string): void {
	useSpeicherStore.getState().statusSetzen(schluessel, "laeuft");
	void ausfuehren(schluessel);
}

/**
 * Fehler-Dialog schließen, ohne zu verwerfen: Der Journal-Eintrag bleibt
 * stehen und wird beim nächsten Öffnen automatisch wiederholt.
 */
function parken(schluessel: string): void {
	useSpeicherStore.getState().abschliessen(schluessel);
}

/** Verwerfen: endgültig aufgeben, auch aus dem Journal entfernen. */
function verwerfen(schluessel: string): void {
	eintragEntfernen(schluessel);
	laeufe.delete(schluessel);
	useSpeicherStore.getState().abschliessen(schluessel);
}

/**
 * Globales Feedback für Hintergrund-Speicherungen: kleiner „Speichert…"-Hinweis
 * während des Requests, danach ein Erfolgs-Dialog (oder ein Fehler-Dialog mit
 * „Erneut versuchen"). Beim Mount werden abgebrochene Requests aus dem lokalen
 * Journal wiederholt – die PWA schließt damit auch beim vorherigen Schließen
 * begonnene Speicherungen ab.
 */
export function SpeicherFeedback({ benutzerId }: { benutzerId?: string }) {
	const eintraege = useSpeicherStore((state) => state.eintraege);

	useEffect(() => {
		// Einträge und Läufe gehören zum angemeldeten Konto: Bei einem Wechsel
		// wird der In-Memory-Zustand verworfen, statt fremde Requests unter
		// dieser Anmeldung weiterzuschicken.
		journalBenutzerSetzen(benutzerId ?? null);
		laeufe.clear();
		useSpeicherStore.setState({ eintraege: [] });
		void ausstehendeWiederholen(benutzerId);
		return () => journalBenutzerSetzen(null);
	}, [benutzerId]);

	const laufende = eintraege.some((eintrag) => eintrag.status === "laeuft");
	const erfolgte = eintraege.filter((eintrag) => eintrag.status === "erfolgt");
	// Ein Dialog nach dem anderen: Der Fehler hat Vorrang, der Erfolg folgt.
	const fehler = eintraege.find(
		(eintrag) => eintrag.status === "fehlgeschlagen",
	);

	return (
		<>
			{laufende && (
				<div
					role="status"
					aria-live="polite"
					className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4"
				>
					<p className="flex items-center gap-2 rounded-full bg-foreground px-4 py-2 text-xs font-medium text-background shadow-lg">
						<LoaderCircle aria-hidden className="size-3.5 animate-spin" />
						Speichert…
					</p>
				</div>
			)}

			{!fehler && (
				<Dialog
					open={erfolgte.length > 0}
					onOpenChange={(open) => {
						if (open) return;
						for (const eintrag of erfolgte) parken(eintrag.schluessel);
					}}
				>
					<DialogContent className="sm:max-w-xs" showCloseButton={false}>
						<DialogHeader>
							<DialogTitle className="flex items-center gap-2">
								<CheckCircle2
									aria-hidden
									className="size-5 text-emerald-600 dark:text-emerald-400"
								/>
								Gespeichert
							</DialogTitle>
							<DialogDescription render={<ul className="list-disc pl-4" />}>
								{erfolgte.map((eintrag) => (
									<li key={eintrag.schluessel}>{eintrag.meldung}</li>
								))}
							</DialogDescription>
						</DialogHeader>
						<Button
							autoFocus
							onClick={() => {
								for (const eintrag of erfolgte) parken(eintrag.schluessel);
							}}
						>
							OK
						</Button>
					</DialogContent>
				</Dialog>
			)}

			{fehler && (
				<Dialog
					open
					onOpenChange={(open) => {
						if (open) return;
						parken(fehler.schluessel);
					}}
				>
					<DialogContent className="sm:max-w-xs">
						<DialogHeader>
							<DialogTitle className="flex items-center gap-2">
								<TriangleAlert
									aria-hidden
									className="size-5 text-amber-600 dark:text-amber-400"
								/>
								Speichern fehlgeschlagen
							</DialogTitle>
							<DialogDescription>
								{fehler.nachricht}
								{!fehler.endgueltig && (
									<>
										{" "}
										Die Speicherung wird beim nächsten Öffnen der App
										automatisch wiederholt.
									</>
								)}
							</DialogDescription>
						</DialogHeader>
						<div className="flex justify-end gap-2">
							{fehler.endgueltig ? (
								<Button
									autoFocus
									variant="outline"
									onClick={() => parken(fehler.schluessel)}
								>
									OK
								</Button>
							) : (
								<>
									<Button
										variant="outline"
										onClick={() => verwerfen(fehler.schluessel)}
									>
										Verwerfen
									</Button>
									<Button
										autoFocus
										onClick={() => wiederholen(fehler.schluessel)}
									>
										Erneut versuchen
									</Button>
								</>
							)}
						</div>
					</DialogContent>
				</Dialog>
			)}
		</>
	);
}

/**
 * Einmal pro Konto und App-Start: abgebrochene Requests wiederholen (Replay).
 * Die kurze Sperre verhindert den Doppellauf durch den StrictMode-Doppel-Mount,
 * blockiert aber keinen echten Neustart oder Kontowechsel.
 */
const wiederholtUm = new Map<string, number>();
const REPLAY_SPERRE_MS = 5000;

async function ausstehendeWiederholen(benutzerId?: string): Promise<void> {
	const konto = benutzerId ?? "";
	if (Date.now() - (wiederholtUm.get(konto) ?? 0) < REPLAY_SPERRE_MS) return;
	wiederholtUm.set(konto, Date.now());

	// Fremde Einträge nicht unter dieser Anmeldung schreiben: Sie bleiben
	// liegen, bis sich das ursprüngliche Konto wieder anmeldet.
	const ausstehend = journalLesen().filter(
		(eintrag) =>
			!eintrag.benutzer || !benutzerId || eintrag.benutzer === benutzerId,
	);

	for (const eintrag of ausstehend) {
		// Requests, die gerade in dieser Sitzung laufen, nicht antasten – der
		// Server dedupliziert zwar über den Schlüssel, ein doppelter Lauf
		// wäre aber unnötig.
		if (laeufe.has(eintrag.schluessel)) continue;

		laeufe.set(eintrag.schluessel, () =>
			wiederholeAnfrageAction({
				entity: eintrag.entity,
				art: eintrag.art,
				felder: eintrag.felder,
			}),
		);
		useSpeicherStore.getState().hinzufuegen({
			schluessel: eintrag.schluessel,
			meldung: erfolgsMeldung(eintrag.label, eintrag.art),
			status: "laeuft",
		});
		await ausfuehren(eintrag.schluessel);
	}
}
