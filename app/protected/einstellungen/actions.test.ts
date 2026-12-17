import { beforeEach, describe, expect, it, vi } from "vitest";

const { revalidatePath, updateEinstellungen, assertDarfAendern } = vi.hoisted(
	() => ({
		revalidatePath: vi.fn(),
		updateEinstellungen: vi.fn(async () => ({})),
		assertDarfAendern: vi.fn(async () => undefined),
	}),
);

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/data/einstellungen", () => ({ updateEinstellungen }));
vi.mock("@/lib/data/session", () => ({ assertDarfAendern }));

import { formMitWerten } from "../__tests__/test-utils";
import { updateEinstellungenAction } from "./actions";

describe("updateEinstellungenAction", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("speichert die Formularwerte und revalidiert Dashboard + Seite", async () => {
		const state = await updateEinstellungenAction(
			{},
			formMitWerten({
				sms_aktiv: "on",
				sms_vorlauf_tage: "2",
				sms_uhrzeit: "08:30",
			}),
		);

		expect(state.success).toBe(true);
		expect(updateEinstellungen).toHaveBeenCalledWith({
			sms_aktiv: true,
			sms_vorlauf_tage: 2,
			sms_uhrzeit: "08:30",
		});
		expect(revalidatePath).toHaveBeenCalledWith("/protected/einstellungen");
		expect(revalidatePath).toHaveBeenCalledWith("/protected");
	});

	it("gibt einen Feldfehler statt 0 zurück, wenn die Vorlaufzeit leer ist", async () => {
		const state = await updateEinstellungenAction(
			{},
			formMitWerten({ sms_vorlauf_tage: "", sms_uhrzeit: "08:00" }),
		);

		expect(state.errors?.sms_vorlauf_tage?.[0]).toBeTruthy();
		expect(updateEinstellungen).not.toHaveBeenCalled();
	});

	it("reicht Schlüssel und erwartete Version an updateEinstellungen durch", async () => {
		const state = await updateEinstellungenAction(
			{},
			formMitWerten({
				sms_aktiv: "on",
				sms_vorlauf_tage: "2",
				sms_uhrzeit: "08:30",
				$schluessel: "anfrage-1",
				$version: "5",
			}),
		);

		expect(state.success).toBe(true);
		expect(updateEinstellungen).toHaveBeenCalledWith(
			{ sms_aktiv: true, sms_vorlauf_tage: 2, sms_uhrzeit: "08:30" },
			{ schluessel: "anfrage-1", version: 5 },
		);
	});

	it("verweigert ein Update mit Schlüssel aber ohne Version", async () => {
		const state = await updateEinstellungenAction(
			{},
			formMitWerten({
				sms_aktiv: "on",
				sms_vorlauf_tage: "2",
				sms_uhrzeit: "08:30",
				$schluessel: "anfrage-1",
			}),
		);

		expect(state.endgueltig).toBe(true);
		expect(updateEinstellungen).not.toHaveBeenCalled();
	});

	it("meldet eine fehlende Anmeldung als Fehlerzustand", async () => {
		assertDarfAendern.mockRejectedValueOnce(new Error("Nicht angemeldet."));

		const state = await updateEinstellungenAction(
			{},
			formMitWerten({
				sms_aktiv: "on",
				sms_vorlauf_tage: "1",
				sms_uhrzeit: "08:00",
			}),
		);

		expect(state.message).toBe("Nicht angemeldet.");
		expect(updateEinstellungen).not.toHaveBeenCalled();
	});

	it("lehnt Gäste ab, ohne zu speichern", async () => {
		assertDarfAendern.mockRejectedValueOnce(
			new Error("Keine Berechtigung – dein Konto hat nur Leserechte."),
		);

		const state = await updateEinstellungenAction(
			{},
			formMitWerten({
				sms_aktiv: "on",
				sms_vorlauf_tage: "1",
				sms_uhrzeit: "08:00",
			}),
		);

		expect(state.message).toContain("Leserechte");
		expect(updateEinstellungen).not.toHaveBeenCalled();
	});
});
