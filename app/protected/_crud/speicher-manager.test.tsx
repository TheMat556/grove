import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	type AnfrageArt,
	eintragEntfernen,
	journalBenutzerSetzen,
	journalieren,
	journalLesen,
} from "./anfrage-journal";
import type { EntityName } from "./async-form";
import type { FormAktion } from "./entity-actions";
import {
	SpeicherFeedback,
	speichereAsync,
	useSpeicherStore,
} from "./speicher-manager";

vi.mock("../kunden/actions", () => ({
	createKundeAction: vi.fn().mockResolvedValue({ success: true }),
	updateKundeAction: vi.fn(),
	deleteKundeAction: vi.fn(),
}));

import { createKundeAction } from "../kunden/actions";
import { wiederholeAnfrageAction } from "./wiederholen";

function storeLeeren() {
	localStorage.clear();
	useSpeicherStore.setState({ eintraege: [] });
}

/** Wie im Formular: erst journalieren, dann mit dem Schlüssel speichern. */
function speichere({
	action,
	formData,
	entity,
	art,
}: {
	action: FormAktion;
	formData: FormData;
	entity: EntityName;
	art: AnfrageArt;
}): Promise<void> {
	const { schluessel } = journalieren(formData, { entity, art });
	return speichereAsync({
		action,
		formData,
		art,
		entity,
		schluessel,
	});
}

describe("Anfrage-Journal (localStorage)", () => {
	beforeEach(storeLeeren);

	it("verwaltet Einträge im Round-Trip", () => {
		const a = journalieren(new FormData(), {
			entity: "kunde",
			art: "create",
		}).schluessel;
		const b = journalieren(new FormData(), {
			entity: "produkt",
			art: "update",
		}).schluessel;

		expect(journalLesen()).toHaveLength(2);

		eintragEntfernen(a);
		expect(journalLesen().map((eintrag) => eintrag.schluessel)).toEqual([b]);

		eintragEntfernen(b);
		expect(journalLesen()).toHaveLength(0);
	});
});

describe("speichereAsync", () => {
	beforeEach(storeLeeren);

	it("journalt vor dem Absenden, übergibt $schluessel und räumt bei Erfolg ab", async () => {
		const action = vi.fn().mockResolvedValue({ success: true });
		const formData = new FormData();
		formData.set("name", "Familie Huber");

		await act(async () => {
			await speichere({
				action,
				formData,
				entity: "kunde",
				art: "create",
			});
		});

		expect(action).toHaveBeenCalledTimes(1);
		const gesendet = action.mock.calls[0][1] as FormData;
		expect(String(gesendet.get("$schluessel"))).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
		);
		// Erfolg: Journal und Store aufgeräumt, Erfolg gemeldet.
		expect(journalLesen()).toHaveLength(0);
		const eintraege = useSpeicherStore.getState().eintraege;
		expect(eintraege).toHaveLength(1);
		expect(eintraege[0].status).toBe("erfolgt");
		expect(eintraege[0].meldung).toBe("Kunde wurde angelegt.");
	});

	it("behält den Journal-Eintrag bei Netzwerkfehlern (Replay beim nächsten Öffnen)", async () => {
		const action = vi.fn().mockRejectedValue(new Error("NetworkError"));

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		expect(journalLesen()).toHaveLength(1);
		const eintraege = useSpeicherStore.getState().eintraege;
		expect(eintraege[0].status).toBe("fehlgeschlagen");
		expect(eintraege[0].nachricht).toBe("NetworkError");
	});

	it("entfernt endgültige Validierungsfehler aus dem Journal", async () => {
		const action = vi
			.fn()
			.mockResolvedValue({ errors: { name: ["Pflichtfeld"] } });

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		// Server-Validierung schlug fehl: erneuter Versuch mit denselben Daten
		// bringt nichts -> kein Replay, aber Fehler im Dialog melden.
		expect(journalLesen()).toHaveLength(0);
		const eintraege = useSpeicherStore.getState().eintraege;
		expect(eintraege[0].status).toBe("endgueltig");
	});

	it("behält Serverfehler mit Meldung für den Retry im Journal", async () => {
		const action = vi
			.fn()
			.mockResolvedValue({ message: "Keine Berechtigung." });

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		expect(journalLesen()).toHaveLength(1);
		const eintraege = useSpeicherStore.getState().eintraege;
		expect(eintraege[0].nachricht).toBe("Keine Berechtigung.");
		expect(eintraege[0].status).toBe("fehlgeschlagen");
	});

	it("entfernt einen endgültigen Serverkonflikt aus dem Journal", async () => {
		const action = vi.fn().mockResolvedValue({
			message: "Inzwischen geändert.",
			endgueltig: true,
		});

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "update",
			});
		});

		expect(journalLesen()).toHaveLength(0);
		expect(useSpeicherStore.getState().eintraege[0].status).toBe("endgueltig");
	});
});

describe("SpeicherFeedback", () => {
	beforeEach(storeLeeren);

	it("zeigt nach erfolgreichem Speichern einen Hinweis statt eines Dialogs", async () => {
		render(<SpeicherFeedback />);
		const action = vi.fn().mockResolvedValue({ success: true });

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		const gespeicherterHinweis = await screen.findByText("Gespeichert");
		expect(gespeicherterHinweis).toBeInTheDocument();
		expect(gespeicherterHinweis.closest('[role="status"]')).toHaveClass(
			"bottom-[calc(3.5rem+env(safe-area-inset-bottom)+1rem)]",
			"md:bottom-4",
		);
		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("blendet den Erfolgshinweis nach kurzer Zeit aus", async () => {
		vi.useFakeTimers();
		render(<SpeicherFeedback />);

		await act(async () => {
			await speichere({
				action: vi.fn().mockResolvedValue({ success: true }),
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		expect(screen.getByText("Gespeichert")).toBeInTheDocument();
		await act(async () => {
			vi.advanceTimersByTime(2500);
		});
		expect(screen.queryByText("Gespeichert")).not.toBeInTheDocument();
		vi.useRealTimers();
	});

	it("bietet bei Fehlern „Erneut versuchen“ und wiederholt den Request", async () => {
		render(<SpeicherFeedback />);
		const action = vi
			.fn()
			.mockResolvedValueOnce({ message: "Server nicht erreichbar." })
			.mockResolvedValueOnce({ success: true });

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		expect(
			await screen.findByRole("heading", { name: "Speichern fehlgeschlagen" }),
		).toBeInTheDocument();
		expect(screen.getByText(/Server nicht erreichbar\./)).toBeInTheDocument();

		await act(async () => {
			fireEvent.click(screen.getByRole("button", { name: "Erneut versuchen" }));
		});

		expect(await screen.findByText("Gespeichert")).toBeInTheDocument();
		expect(action).toHaveBeenCalledTimes(2);
		// Nach dem erfolgreichen Retry ist auch das Journal leer.
		expect(journalLesen()).toHaveLength(0);
	});

	it("wiederholt fehlgeschlagene Speicherungen, sobald die Verbindung zurück ist", async () => {
		render(<SpeicherFeedback />);
		const action = vi
			.fn()
			.mockRejectedValueOnce(new Error("Failed to fetch"))
			.mockResolvedValueOnce({ success: true });

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		expect(
			await screen.findByRole("heading", { name: "Speichern fehlgeschlagen" }),
		).toBeInTheDocument();

		await act(async () => {
			window.dispatchEvent(new Event("online"));
		});

		expect(await screen.findByText("Gespeichert")).toBeInTheDocument();
		expect(action).toHaveBeenCalledTimes(2);
		expect(journalLesen()).toHaveLength(0);
	});

	it("wiederholt einen weggeklickten Fehler, sobald die Verbindung zurück ist", async () => {
		render(<SpeicherFeedback />);
		const action = vi
			.fn()
			.mockRejectedValueOnce(new Error("Failed to fetch"))
			.mockResolvedValueOnce({ success: true });

		await act(async () => {
			await speichere({
				action,
				formData: new FormData(),
				entity: "kunde",
				art: "create",
			});
		});

		expect(
			await screen.findByRole("heading", { name: "Speichern fehlgeschlagen" }),
		).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: "Close" }));
		expect(useSpeicherStore.getState().eintraege[0].status).toBe("geparkt");

		await act(async () => {
			window.dispatchEvent(new Event("online"));
		});

		expect(await screen.findByText("Gespeichert")).toBeInTheDocument();
		expect(action).toHaveBeenCalledTimes(2);
		expect(journalLesen()).toHaveLength(0);
	});

	it("wiederholt keine Einträge eines anderen Kontos", async () => {
		vi.mocked(createKundeAction).mockClear();
		journalBenutzerSetzen("konto-a");
		journalieren(new FormData(), { entity: "kunde", art: "create" });
		journalBenutzerSetzen("konto-b");
		journalieren(new FormData(), { entity: "kunde", art: "create" });

		render(<SpeicherFeedback benutzerId="konto-b" />);

		expect(await screen.findByText("Gespeichert")).toBeInTheDocument();
		expect(createKundeAction).toHaveBeenCalledTimes(1);
		expect(journalLesen()).toHaveLength(1);
		expect(journalLesen()[0].benutzer).toBe("konto-a");
	});

	it("wiederholt offene Requests beim Mount unter StrictMode genau einmal", async () => {
		vi.mocked(createKundeAction).mockClear();
		journalBenutzerSetzen("konto-1");
		journalieren(new FormData(), { entity: "kunde", art: "create" });

		render(
			<StrictMode>
				<SpeicherFeedback benutzerId="konto-1" />
			</StrictMode>,
		);

		expect(await screen.findByText("Gespeichert")).toBeInTheDocument();
		expect(createKundeAction).toHaveBeenCalledTimes(1);
		expect(journalLesen()).toHaveLength(0);
	});
});

describe("wiederholeAnfrageAction", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		storeLeeren();
	});

	it("ruft die registrierte Action mit den journaisten Feldern auf", async () => {
		const state = await wiederholeAnfrageAction({
			entity: "kunde",
			art: "create",
			felder: { name: "Familie Huber", $schluessel: "schluessel-1" },
		});

		expect(createKundeAction).toHaveBeenCalledTimes(1);
		const formData = vi.mocked(createKundeAction).mock.calls[0][1] as FormData;
		expect(formData.get("name")).toBe("Familie Huber");
		expect(formData.get("$schluessel")).toBe("schluessel-1");
		expect(state.success).toBe(true);
	});

	it("meldet unbekannte Entities statt zu werfen", async () => {
		const state = await wiederholeAnfrageAction({
			entity: "unbekannt",
			art: "create",
			felder: {},
		});

		expect(state.message).toBeDefined();
	});
});
