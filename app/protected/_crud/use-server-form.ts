"use client";

import {
	type FormEvent,
	startTransition,
	useActionState,
	useEffect,
	useRef,
	useState,
} from "react";
import { journalieren } from "./anfrage-journal";
import type { AsyncFormConfig } from "./async-form";
import type { EntityFormState } from "./entity-actions";
import { speichereAsync } from "./speicher-manager";

/**
 * Formular-State einer Server-Action. Bewusst ohne `action`-Prop: React 19
 * resettet unkontrollierte Felder nach jedem Action-Lauf – auch wenn die
 * Action nur Validierungsfehler meldet – und würde so getippte Werte löschen.
 * Der manuelle Dispatch umgeht den Auto-Reset (s. kunde-form.test).
 *
 * Ohne `async`-Konfiguration (blockierend): `isPending` zeigt den Lauf, der
 * State kommt aus der Action, `onSuccess` feuert nach dem Server-Erfolg.
 * Mit `async`-Konfiguration: Feldfehler kommen aus `pruefen` (sofort, ohne
 * Server), `onSuccess` feuert nach dauerhaftem Journal-Eintrag (Dialog
 * schließen), das Speichern läuft im Hintergrund weiter
 * (speicher-manager.tsx). Ist das Journal nicht schreibbar (Speicher voll
 * oder gesperrt), wird blockierend gespeichert, damit nichts verloren geht.
 *
 * `onSuccess` wird über eine Ref gehalten: Aufrufer übergeben oft Inline-
 * Funktionen, die bei jedem Render neu entstehen – ohne Ref würde der Effekt
 * dann mehrfach feuern.
 */
export function useServerForm<S extends EntityFormState>(
	// Rückgabe bewusst breit: create- und update-Action eines Entity haben
	// unterschiedlich schmale Zustände (z. B. KundeFormState vs. EntityFormState).
	action: (prevState: S, formData: FormData) => Promise<EntityFormState>,
	initialState: S,
	onSuccess?: (state: S) => void,
	async?: AsyncFormConfig,
) {
	// Casts nur, weil create- und update-Action eines Entity unterschiedlich
	// schmale Zustandstypen liefern; zur Laufzeit ist es dieselbe Funktion.
	const [rohState, formAction, isPending] = useActionState(
		action as unknown as (
			state: EntityFormState,
			payload: FormData,
		) => EntityFormState,
		initialState as EntityFormState,
	);
	const [
		// Async-Modus: Zustand trägt nur die Prüffehler des letzten Absendens
		// (stabile Identität zwischen den Renders, wie der Action-State im
		// blockierenden Modus – ReservierungForm vergleicht darauf).
		asyncState,
		setAsyncState,
	] = useState<EntityFormState>(initialState as EntityFormState);
	// false = Journal nicht schreibbar: ab dann blockierend speichern.
	const [asynchronAktiv, setAsynchronAktiv] = useState(true);
	const onSuccessRef = useRef(onSuccess);
	useEffect(() => {
		onSuccessRef.current = onSuccess;
	});

	// Blockierender Modus (auch der Fallback): Erfolg kommt vom Server.
	const blockierend = !async || !asynchronAktiv;
	useEffect(() => {
		if (!blockierend) return;
		if (rohState.success) onSuccessRef.current?.(rohState as S);
	}, [rohState, blockierend]);

	// Async-Modus: die Antwort des Servers verarbeitet der Speicher-Manager
	// (Erfolgs-/Fehler-Dialog); das Formular sieht nur lokale Prüffehler.
	const state = blockierend ? (rohState as S) : (asyncState as S);

	// Verhindert Doppelsubmits im Async-Modus, solange der Request läuft
	// (der Dialog schließt sofort, aber useEffects/Seiten bleiben montiert).
	// `laeuft` macht den Zustand zusätzlich sichtbar: Seiten-Formulare (z. B.
	// Einstellungen) deaktivieren ihren Knopf, bis der Write durch ist.
	const eingereicht = useRef(false);
	const [laeuft, setLaeuft] = useState(false);

	const submit = (formData: FormData) => {
		if (!async) {
			startTransition(() => formAction(formData));
			return;
		}

		if (eingereicht.current) return;
		const fehler = async.pruefen(formData);
		if (fehler) {
			setAsyncState({ errors: fehler });
			return;
		}

		const journal = journalieren(formData, {
			entity: async.entity,
			art: async.art,
			label: async.label,
		});
		if (!journal.dauerhaft) {
			// Ohne dauerhaften Journal-Eintrag gäbe es keinen Replay nach einem
			// App-Neustart: blockierend speichern, damit der Write nicht
			// stillschweigend verloren gehen kann.
			setAsynchronAktiv(false);
			startTransition(() => formAction(formData));
			return;
		}

		eingereicht.current = true;
		setLaeuft(true);
		setAsyncState(initialState as EntityFormState);
		// Erst nach dauerhaftem Eintrag schließen, dann im Hintergrund
		// speichern – Erfolg kommt über den Feedback-Dialog.
		onSuccessRef.current?.(state);
		void speichereAsync({
			action: action as unknown as (
				state: EntityFormState,
				formData: FormData,
			) => Promise<EntityFormState>,
			formData,
			entity: async.entity,
			art: async.art,
			label: async.label,
			schluessel: journal.schluessel,
		}).finally(() => {
			eingereicht.current = false;
			setLaeuft(false);
		});
	};

	return {
		state,
		isPending: isPending || laeuft,
		/** Für Formulare, die ihr FormData selbst bauen (kein <form> möglich). */
		submit,
		formProps: {
			onSubmit: (event: FormEvent<HTMLFormElement>) => {
				event.preventDefault();
				submit(new FormData(event.currentTarget));
			},
		},
	};
}
