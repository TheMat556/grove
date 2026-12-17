import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { speichereAsync } = vi.hoisted(() => ({
	speichereAsync: vi.fn(
		(_options: {
			art: string;
			entity: string;
			schluessel: string;
			formData: FormData;
		}) => Promise.resolve(),
	),
}));

vi.mock("./actions", () => ({
	createKundeAction: vi.fn(),
	updateKundeAction: vi.fn(),
}));
// KundeForm speichert asynchron: Der Speicher-Manager ist hier gemockt, das
// geprüfte FormData geht direkt an ihn.
vi.mock("../_crud/speicher-manager", () => ({ speichereAsync }));

import { journalLesen } from "../_crud/anfrage-journal";
import { KundeForm } from "./kunde-form";

function absenden() {
	fireEvent.submit(
		screen.getByRole("button", { name: "Kunde anlegen" }).closest("form")!,
	);
}

describe("KundeForm", () => {
	beforeEach(() => {
		localStorage.clear();
		vi.mocked(speichereAsync).mockClear();
	});

	it("zeigt lokale Prüffehler, behält getippte Werte und speichert nicht", () => {
		render(<KundeForm mode="create" />);

		const plz = screen.getByLabelText("PLZ") as HTMLInputElement;
		fireEvent.change(plz, { target: { value: "3100" } });
		absenden();

		expect(screen.getByText("Name ist erforderlich.")).toBeInTheDocument();
		expect(plz.value).toBe("3100");
		expect(speichereAsync).not.toHaveBeenCalled();
	});

	it("speichert gültige Eingaben asynchron mit denselben Werten", () => {
		render(<KundeForm mode="create" />);

		fireEvent.change(screen.getByLabelText("Name"), {
			target: { value: "Familie Huber" },
		});
		fireEvent.change(screen.getByLabelText("Telefon"), {
			target: { value: "+43 664 1234567" },
		});
		const plz = screen.getByLabelText("PLZ") as HTMLInputElement;
		fireEvent.change(plz, { target: { value: "3100" } });
		fireEvent.change(screen.getByLabelText("Adresse"), {
			target: { value: "Hauptplatz 1" },
		});
		absenden();

		expect(speichereAsync).toHaveBeenCalledTimes(1);
		const options = vi.mocked(speichereAsync).mock.calls[0][0];
		expect(options.art).toBe("create");
		expect(options.entity).toBe("kunde");
		// Der Speicherung müssen dieselben Werte erreichen, die im Formular stehen.
		expect(options.formData.get("plz")).toBe("3100");
		expect(options.formData.get("name")).toBe("Familie Huber");
		// Journaliert wird vor dem Absenden, mit Entity und Schlüssel.
		const eintrag = journalLesen()[0];
		expect(eintrag.entity).toBe("kunde");
		expect(eintrag.schluessel).toBe(options.schluessel);
	});

	it("validiert Felder direkt beim Tippen", () => {
		render(<KundeForm mode="create" />);

		const name = screen.getByLabelText("Name");
		fireEvent.change(name, { target: { value: "M" } });
		expect(
			screen.queryByText("Name ist erforderlich."),
		).not.toBeInTheDocument();

		fireEvent.change(name, { target: { value: " " } });
		expect(screen.getByText("Name ist erforderlich.")).toBeInTheDocument();

		const telefon = screen.getByLabelText("Telefon");
		fireEvent.change(telefon, { target: { value: "123" } });
		expect(
			screen.getByText("Telefonnummer mit mindestens 8 Ziffern."),
		).toBeInTheDocument();

		fireEvent.change(telefon, { target: { value: "+43 664 1234567" } });
		expect(
			screen.queryByText("Telefonnummer mit mindestens 8 Ziffern."),
		).not.toBeInTheDocument();
	});
});
