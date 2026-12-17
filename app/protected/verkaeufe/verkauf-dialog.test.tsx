import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { cloneElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { createVerkaufAction, createReservierungAction } = vi.hoisted(() => ({
	createVerkaufAction: vi.fn(),
	createReservierungAction: vi.fn(),
}));

vi.mock("@/components/ui/popover", () => ({
	Popover: ({ children }: { children: ReactNode }) => <>{children}</>,
	PopoverTrigger: ({
		render,
		children,
	}: {
		render: ReactElement;
		children: ReactNode;
	}) => cloneElement(render, {}, children),
	PopoverContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/ui/calendar", () => ({
	Calendar: ({ onSelect }: { onSelect: (value: Date | undefined) => void }) => (
		<button
			type="button"
			onClick={() => onSelect(new Date(Date.now() + 10 * 86400000))}
		>
			Pick date
		</button>
	),
}));

vi.mock("@/components/ui/select", async () =>
	(await import("@/test/select-mock")).mockSelect(),
);

vi.mock("../kunden/kunden-select", () => ({
	KundenSelect: ({
		id,
		kunden,
		value,
		onChange,
		onAnlegen,
	}: {
		id: string;
		kunden: Array<{ id: string; name: string }>;
		value: string;
		onChange: (kundeId: string) => void;
		onAnlegen: () => void;
	}) => (
		<select
			id={id}
			name="kunde_id"
			value={value}
			onChange={(event) => {
				const naechster = event.target.value;
				if (naechster === "__anlegen__") onAnlegen();
				else onChange(naechster);
			}}
		>
			<option value="" />
			{kunden.map((kunde) => (
				<option key={kunde.id} value={kunde.id}>
					{kunde.name}
				</option>
			))}
			<option value="__anlegen__">+ Kunde anlegen</option>
		</select>
	),
}));

vi.mock("./actions", () => ({
	createVerkaufAction,
	updateVerkaufAction: vi.fn(),
	deleteVerkaufAction: vi.fn(),
}));
vi.mock("../reservierungen/actions", () => ({
	createReservierungAction,
	updateReservierungAction: vi.fn(),
	deleteReservierungAction: vi.fn(),
}));
vi.mock("../kunden/actions", () => ({
	createKundeAction: vi.fn(),
	updateKundeAction: vi.fn(),
	deleteKundeAction: vi.fn(),
}));

import { VerkaufDialog } from "./verkauf-dialog";

const saisonId = "11111111-1111-4111-8111-111111111111";
const standId = "22222222-2222-4222-8222-222222222222";
const verkaufId = "33333333-3333-4333-8333-333333333333";
const kundeId = "44444444-4444-4444-8444-444444444444";
const produktId = "55555555-5555-4555-8555-555555555555";
const produkt = {
	id: produktId,
	art: "Baum",
	bezeichnung: "Nordmanntanne",
	von_cm: 150,
	bis_cm: 200,
};

function renderDialog() {
	render(
		<VerkaufDialog
			saisonId={saisonId}
			staende={[{ id: standId, bezeichnung: "Stand Nord" }]}
			produkte={[produkt]}
			preise={{}}
			kunden={[{ id: kundeId, name: "Familie Huber" }]}
			trigger={<button type="button">Neu</button>}
		/>,
	);
}

/** Anlegen abschicken: Action ist gemockt, Formular meldet Erfolg. */
async function verkaufSpeichern({
	mitReservierung = true,
}: {
	mitReservierung?: boolean;
} = {}) {
	fireEvent.click(screen.getByRole("button", { name: "Neu" }));
	fireEvent.change(screen.getByLabelText("Stand"), {
		target: { value: standId },
	});
	fireEvent.change(screen.getByLabelText("Produkt"), {
		target: { value: produktId },
	});
	if (mitReservierung) {
		fireEvent.click(
			screen.getByRole("checkbox", { name: "Reservierung anlegen" }),
		);
	}
	fireEvent.submit(
		screen
			.getByRole("button", { name: mitReservierung ? "Weiter" : "Speichern" })
			.closest("form")!,
	);
	await waitFor(() => expect(createVerkaufAction).toHaveBeenCalled());
	if (mitReservierung) {
		await waitFor(() => {
			expect(
				screen.getByRole("heading", { name: "Reservierung anlegen" }),
			).toBeInTheDocument();
		});
	}
}

describe("VerkaufDialog", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		createVerkaufAction.mockResolvedValue({
			success: true,
			verkauf: { id: verkaufId, stand_id: standId },
			positionen: [],
		});
		createReservierungAction.mockResolvedValue({ success: true });
	});

	it("zeigt den Stepper und öffnet nach Weiter den Reservierungsschritt", async () => {
		renderDialog();
		fireEvent.click(screen.getByRole("button", { name: "Neu" }));

		// Stepper sitzt oberhalb von Titel/Beschreibung (erstes Element im Dialog).
		const dialogInhalt = document.querySelector('[data-slot="dialog-content"]');
		expect(dialogInhalt?.firstElementChild?.tagName).toBe("DIV");
		expect(
			dialogInhalt?.firstElementChild?.querySelector("ol"),
		).toBeInTheDocument();
		// Im ersten Schritt gibt es nichts zurückzusetzen.
		expect(
			screen.queryByRole("button", { name: "Zurück zum Verkauf" }),
		).not.toBeInTheDocument();
		// Stepper: beide Schritte sichtbar, Schritt 1 aktiv.
		expect(screen.getByText("Verkauf")).toBeInTheDocument();
		expect(
			screen
				.getByText("Verkauf")
				.closest("li")
				?.querySelector('[aria-current="step"]'),
		).toHaveTextContent("1");

		const reservierungAnlegen = screen.getByRole("checkbox", {
			name: "Reservierung anlegen",
		});
		expect(reservierungAnlegen).toHaveAttribute("aria-checked", "false");
		fireEvent.click(reservierungAnlegen);

		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: standId },
		});
		fireEvent.submit(
			screen.getByRole("button", { name: "Weiter" }).closest("form")!,
		);
		await waitFor(() => {
			expect(
				screen.getByRole("heading", { name: "Reservierung anlegen" }),
			).toBeInTheDocument();
		});
		expect(
			screen
				.getByText("Reservierung", { selector: "li span:last-child" })
				.closest("li")
				?.querySelector('[aria-current="step"]'),
		).toHaveTextContent("2");
		// Zurück steht jetzt oben bei der Schritt-Anzeige.
		expect(
			screen.getByRole("button", { name: "Zurück zum Verkauf" }),
		).toBeInTheDocument();
	});

	it("speichert bei deaktivierter Reservierung und schließt den Dialog", async () => {
		renderDialog();
		await verkaufSpeichern({ mitReservierung: false });

		await waitFor(() => {
			expect(
				screen.queryByRole("heading", { name: "Verkauf erfassen" }),
			).not.toBeInTheDocument();
		});
		expect(createVerkaufAction).toHaveBeenCalledTimes(1);
		expect(createReservierungAction).not.toHaveBeenCalled();
		expect(
			screen.queryByRole("heading", { name: "Reservierung anlegen" }),
		).not.toBeInTheDocument();
	});

	it("schließt ohne Reservierung, bevor die Server-Aktion antwortet", async () => {
		let aufloesen: (() => void) | undefined;
		vi.mocked(createVerkaufAction).mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					aufloesen = () =>
						resolve({
							success: true,
							verkauf: { id: verkaufId, stand_id: standId },
							positionen: [],
						});
				}),
		);
		renderDialog();
		fireEvent.click(screen.getByRole("button", { name: "Neu" }));
		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: standId },
		});
		fireEvent.change(screen.getByLabelText("Produkt"), {
			target: { value: produktId },
		});
		fireEvent.submit(
			screen.getByRole("button", { name: "Speichern" }).closest("form")!,
		);

		await waitFor(() => expect(createVerkaufAction).toHaveBeenCalledTimes(1));
		expect(
			screen.queryByRole("heading", { name: "Verkauf erfassen" }),
		).not.toBeInTheDocument();
		expect(aufloesen).toBeDefined();
		await act(async () => {
			aufloesen?.();
		});
	});

	it("validiert vor dem asynchronen Speichern clientseitig", async () => {
		renderDialog();
		fireEvent.click(screen.getByRole("button", { name: "Neu" }));
		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: standId },
		});
		fireEvent.submit(
			screen.getByRole("button", { name: "Speichern" }).closest("form")!,
		);

		expect(createVerkaufAction).not.toHaveBeenCalled();
		expect(
			screen.getByRole("heading", { name: "Verkauf erfassen" }),
		).toBeInTheDocument();
	});

	it("kehrt über Zurück zum Verkauf zum gespeicherten Verkauf zurück", async () => {
		renderDialog();
		await verkaufSpeichern();

		fireEvent.click(screen.getByRole("button", { name: "Zurück zum Verkauf" }));
		await waitFor(() => {
			expect(
				screen.getByRole("heading", { name: "Verkauf bearbeiten" }),
			).toBeInTheDocument();
		});
	});

	it("schließt nach dem Speichern auch ohne Reservierung", async () => {
		renderDialog();
		await verkaufSpeichern();

		// Stand kommt fest aus dem Verkauf, kein zweites Stand-Select.
		expect(screen.queryByLabelText("Stand")).not.toBeInTheDocument();

		// Der Verkauf ist bereits gespeichert; die Reservierung ist optional.
		fireEvent.click(screen.getByRole("button", { name: "Ohne Reservierung" }));
		await waitFor(() => {
			expect(
				screen.queryByRole("heading", { name: "Reservierung anlegen" }),
			).not.toBeInTheDocument();
		});
		expect(createReservierungAction).not.toHaveBeenCalled();
	});

	it("verknüpft die Reservierung mit dem gespeicherten Verkauf", async () => {
		renderDialog();
		await verkaufSpeichern();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: kundeId },
		});
		// Der Reservierungsschritt validiert clientseitig: ein gültiges
		// (zukünftiges) Datum ist nötig, bevor die Action aufgerufen wird.
		fireEvent.click(screen.getByRole("button", { name: "Pick date" }));
		fireEvent.submit(
			screen
				.getByRole("button", { name: "Reservierung anlegen" })
				.closest("form")!,
		);

		await waitFor(() => {
			expect(createReservierungAction).toHaveBeenCalled();
		});
		const formData = vi.mocked(createReservierungAction).mock
			.calls[0][1] as FormData;
		expect(formData.get("verkauf_id")).toBe(verkaufId);
		expect(formData.get("stand_id")).toBe(standId);
		expect(formData.get("saison_id")).toBe(saisonId);
	});

	it("beginnt beim erneuten Öffnen wieder bei den Verkaufsdaten", async () => {
		renderDialog();
		await verkaufSpeichern();

		fireEvent.click(screen.getByRole("button", { name: "Close" }));
		fireEvent.click(screen.getByRole("button", { name: "Neu" }));

		await waitFor(() => {
			expect(
				screen.getByRole("heading", { name: "Verkauf erfassen" }),
			).toBeInTheDocument();
		});
		expect(
			screen.getByRole("checkbox", { name: "Reservierung anlegen" }),
		).toHaveAttribute("aria-checked", "false");
	});
});
