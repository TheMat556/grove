"use client";

import { CheckCircle2, LoaderCircle, TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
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
	journalBenutzer,
	journalBenutzerSetzen,
	journalLesen,
} from "./anfrage-journal";
import { ENTITY_LABEL, type EntityName } from "./async-form";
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

/** Weggeklickte Fehler, die beim Online-Event trotzdem wiederholt werden. */
const geparkt = new Map<string, SpeicherEintrag>();

/**
 * Speichert ein (client-seitig bereits geprüftes) Formular im Hintergrund.
 * Der Request ist beim Aufruf bereits journaliert (`schluessel` kommt vom
 * Aufrufer), damit der Dialog erst nach dauerhaftem Eintrag schließt – der
 * Server überspringt bereits ausgeführte Writes über den $schluessel. Das
 * Ergebnis meldet der <SpeicherFeedback/>-Dialog (im geschützten Layout).
 */
export async function speichereAsync(options: {
	action: FormAktion;
	formData: FormData;
	art: AnfrageArt;
	entity: EntityName;
	schluessel: string;
}): Promise<void> {
	const { action, formData, art, entity, schluessel } = options;

	laeufe.set(schluessel, () => action({}, formData));
	useSpeicherStore.getState().hinzufuegen({
		schluessel,
		meldung: erfolgsMeldung(ENTITY_LABEL[entity], art),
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
		// (Knopf im Fehler-Dialog, Online-Event oder automatisch beim nächsten
		// Öffnen).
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
 * stehen und wird beim nächsten Öffnen oder Online-Event automatisch
 * wiederholt.
 */
function parken(schluessel: string): void {
	const eintrag = useSpeicherStore
		.getState()
		.eintraege.find((eintrag) => eintrag.schluessel === schluessel);
	if (eintrag?.status === "fehlgeschlagen" && !eintrag.endgueltig) {
		geparkt.set(schluessel, eintrag);
	}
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
	const replayFuer = useRef<string | null>(null);

	useEffect(() => {
		// Einträge und Läufe gehören zum angemeldeten Konto: Bei einem Wechsel
		// wird der In-Memory-Zustand verworfen, statt fremde Requests unter
		// dieser Anmeldung weiterzuschicken. Der Ref überspringt den zweiten
		// StrictMode-Durchlauf desselben Kontos.
		journalBenutzerSetzen(benutzerId ?? null);
		const konto = benutzerId ?? "";
		if (replayFuer.current === konto) return () => journalBenutzerSetzen(null);
		replayFuer.current = konto;
		laeufe.clear();
		geparkt.clear();
		useSpeicherStore.setState({ eintraege: [] });
		void ausstehendeWiederholen(benutzerId);
		return () => journalBenutzerSetzen(null);
	}, [benutzerId]);

	useEffect(() => {
		// Verbindung zurück: fehlgeschlagene, wiederholbare Requests automatisch
		// erneut senden, ohne die App neu zu öffnen.
		const beiOnline = () => {
			for (const eintrag of useSpeicherStore.getState().eintraege) {
				if (eintrag.status === "fehlgeschlagen" && !eintrag.endgueltig) {
					wiederholen(eintrag.schluessel);
				}
			}
			for (const [schluessel, eintrag] of geparkt) {
				geparkt.delete(schluessel);
				useSpeicherStore.getState().hinzufuegen({
					...eintrag,
					status: "laeuft",
					nachricht: undefined,
					endgueltig: undefined,
				});
				void ausfuehren(schluessel);
			}
		};
		window.addEventListener("online", beiOnline);
		return () => window.removeEventListener("online", beiOnline);
	}, []);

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
										Die Speicherung wird automatisch wiederholt, sobald die
										Verbindung wiederhergestellt ist, oder beim nächsten Öffnen
										der App.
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

/** Abgebrochene Requests wiederholen (Replay). */
async function ausstehendeWiederholen(benutzerId?: string): Promise<void> {
	// Fremde Einträge nicht unter dieser Anmeldung schreiben: Sie bleiben
	// liegen, bis sich das ursprüngliche Konto wieder anmeldet. Einträge ohne
	// Konto sind nicht zuordenbar und werden nie automatisch ausgeführt.
	if (!benutzerId) return;
	const ausstehend = journalLesen().filter(
		(eintrag) => eintrag.benutzer === benutzerId,
	);

	for (const eintrag of ausstehend) {
		// Während des Wartens auf die vorherige Action kann das Konto wechseln.
		if (journalBenutzer() !== benutzerId) return;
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
			meldung: erfolgsMeldung(ENTITY_LABEL[eintrag.entity], eintrag.art),
			status: "laeuft",
		});
		await ausfuehren(eintrag.schluessel);
	}
}
