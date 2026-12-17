import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { cloneElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reservierungInsertSchema } from "@/lib/schemas/reservierung";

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
	Calendar: ({
		onSelect,
		disabled,
	}: {
		onSelect: (value: Date | undefined) => void;
		disabled?: { before: Date };
	}) => (
		<>
			<button
				type="button"
				data-gesperrt={disabled?.before ? "ja" : "nein"}
				onClick={() => onSelect(new Date(Date.now() + 10 * 86400000))}
			>
				Pick date
			</button>
			<button
				type="button"
				onClick={() => onSelect(new Date(Date.now() + 20 * 86400000))}
			>
				Pick other date
			</button>
			<button type="button" onClick={() => onSelect(new Date("2026-06-15"))}>
				Pick past date
			</button>
		</>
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
	createReservierungAction: vi.fn().mockResolvedValue({ success: true }),
	updateReservierungAction: vi.fn(),
}));
vi.mock("../kunden/actions", () => ({
	createKundeAction: vi.fn().mockResolvedValue({}),
	updateKundeAction: vi.fn(),
	deleteKundeAction: vi.fn(),
}));

import { useSpeicherStore } from "../_crud/speicher-manager";
import { createKundeAction } from "../kunden/actions";
import { createReservierungAction } from "./actions";
import { ReservierungForm } from "./reservierung-form";

const saisonId = "11111111-1111-4111-8111-111111111111";
const standId = "22222222-2222-4222-8222-222222222222";
const kundeId = "33333333-3333-4333-8333-333333333333";
const verkaufId = "44444444-4444-4444-8444-444444444444";
const neuerKundeId = "55555555-5555-4555-8555-555555555555";

function renderForm(
	props: {
		verkaeufe?: Array<{ id: string; label: string }>;
		onSuccess?: () => void;
	} = {},
) {
	render(
		<ReservierungForm
			mode="create"
			saisonId={saisonId}
			staende={[{ id: standId, bezeichnung: "Stand Nord" }]}
			kunden={[{ id: kundeId, name: "Familie Huber" }]}
			onSuccess={() => {}}
			{...props}
		/>,
	);
}

function submitForm(form?: HTMLFormElement) {
	fireEvent.submit(
		form ??
			screen
				.getByRole("button", { name: "Reservierung anlegen" })
				.closest("form")!,
	);
}

/** Füllt die Pflichtfelder: gültiger Kunde, Stand und zukünftiges Datum. */
function pflichtFuellen() {
	fireEvent.change(screen.getByLabelText("Kunde"), {
		target: { value: kundeId },
	});
	fireEvent.change(screen.getByLabelText("Stand"), {
		target: { value: standId },
	});
	fireEvent.click(screen.getByRole("button", { name: "Pick date" }));
}

async function gesendeteFormData() {
	await waitFor(() => {
		expect(createReservierungAction).toHaveBeenCalled();
	});
	return vi.mocked(createReservierungAction).mock.calls[0][1] as FormData;
}

describe("ReservierungForm", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(createReservierungAction)
			.mockReset()
			.mockResolvedValue({ success: true });
		vi.mocked(createKundeAction).mockReset().mockResolvedValue({});
		// Hintergrund-Speicherungen (Journal + Feedback-Store) je Test leeren.
		localStorage.clear();
		useSpeicherStore.setState({ eintraege: [] });
	});

	it("sendet alle Felder mit gültigen Werten (UUIDs + ISO-Datum)", async () => {
		renderForm();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: kundeId },
		});
		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: standId },
		});
		fireEvent.click(screen.getByRole("button", { name: "Pick date" }));

		submitForm();
		const formData = await gesendeteFormData();

		expect(formData.get("saison_id")).toBe(saisonId);
		expect(formData.get("kunde_id")).toBe(kundeId);
		expect(formData.get("stand_id")).toBe(standId);
		expect(formData.get("versandart")).toBe("abholung");
		expect(formData.get("geplantes_datum")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
	});

	it("sperrt beim Anlegen vergangene Tage im Kalender", () => {
		renderForm();

		expect(screen.getByRole("button", { name: "Pick date" })).toHaveAttribute(
			"data-gesperrt",
			"ja",
		);
	});

	it("blendet einen Datumsfehler aus, sobald ein Datum gewählt ist", async () => {
		renderForm();

		// Ohne Datum: Fehler sofort aus der Client-Prüfung, ohne Server-Rundreise.
		submitForm();
		await waitFor(() => {
			expect(screen.getByText("Ungültiges Datum")).toBeInTheDocument();
		});
		expect(createReservierungAction).not.toHaveBeenCalled();

		fireEvent.click(screen.getByRole("button", { name: "Pick date" }));

		await waitFor(() => {
			expect(screen.queryByText("Ungültiges Datum")).not.toBeInTheDocument();
		});
	});

	it("lässt beim erneuten Absenden keinen alten Datumsfehler aufblitzen", async () => {
		renderForm();

		// Ohne Datum: Fehler aus der Client-Prüfung.
		submitForm();
		await waitFor(() => {
			expect(screen.getByText("Ungültiges Datum")).toBeInTheDocument();
		});

		pflichtFuellen();
		await waitFor(() => {
			expect(screen.queryByText("Ungültiges Datum")).not.toBeInTheDocument();
		});

		// Erneut absenden (jetzt gültig): der alte Fehler bleibt weg.
		submitForm();
		await waitFor(() => {
			expect(createReservierungAction).toHaveBeenCalledTimes(1);
		});
		expect(screen.queryByText("Ungültiges Datum")).not.toBeInTheDocument();
	});

	it("blendet den Kunden-Fehler aus, sobald ein Kunde gewählt ist", async () => {
		vi.mocked(createReservierungAction).mockResolvedValueOnce({
			errors: { kunde_id: ["Ungültiger Kunde."] },
		} as never);
		renderForm();

		submitForm();
		await waitFor(() => {
			expect(screen.getByText("Ungültiger Kunde.")).toBeInTheDocument();
		});

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: kundeId },
		});

		await waitFor(() => {
			expect(screen.queryByText("Ungültiger Kunde.")).not.toBeInTheDocument();
		});
	});

	it("blendet den Kunden-Fehler aus, sobald der Inline-Kunde angelegt ist", async () => {
		vi.mocked(createReservierungAction).mockResolvedValueOnce({
			errors: { kunde_id: ["Ungültiger Kunde."] },
		} as never);
		vi.mocked(createKundeAction).mockResolvedValueOnce({
			success: true,
			kunde: { id: neuerKundeId, name: "Neue Familie" },
		} as never);
		renderForm();

		submitForm();
		await waitFor(() => {
			expect(screen.getByText("Ungültiger Kunde.")).toBeInTheDocument();
		});

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: "__anlegen__" },
		});
		await waitFor(() => {
			expect(screen.getByLabelText("Name")).toBeInTheDocument();
		});
		fireEvent.change(screen.getByLabelText("Name"), {
			target: { value: "Neue Familie" },
		});
		fireEvent.change(screen.getByLabelText("Telefon"), {
			target: { value: "+43 664 1234567" },
		});
		fireEvent.change(screen.getByLabelText("PLZ"), {
			target: { value: "3100" },
		});
		fireEvent.change(screen.getByLabelText("Adresse"), {
			target: { value: "Hauptstraße 1" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Kunde anlegen" }));

		await waitFor(() => {
			expect(screen.getByLabelText("Kunde")).toHaveValue(neuerKundeId);
		});
		expect(screen.queryByText("Ungültiger Kunde.")).not.toBeInTheDocument();
	});

	it("erlaubt beim Bearbeiten weiterhin vergangene Termine", () => {
		render(
			<ReservierungForm
				mode="edit"
				saisonId={saisonId}
				staende={[{ id: standId, bezeichnung: "Stand Nord" }]}
				kunden={[{ id: kundeId, name: "Familie Huber" }]}
				reservierung={
					{
						id: "66666666-6666-4666-8666-666666666666",
						saison_id: saisonId,
						stand_id: standId,
						profil_id: "77777777-7777-4777-8777-777777777777",
						kunde_id: kundeId,
						versandart: "abholung",
						geplantes_datum: "2026-06-01",
						status: "offen",
						anzahlungsbetrag: null,
						anmerkung: null,
						reserviert_am: "2026-05-01T09:00:00.000Z",
					} as never
				}
				onSuccess={() => {}}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Pick date" }));

		expect(
			screen.queryByText(
				"Geplantes Datum darf nicht in der Vergangenheit liegen.",
			),
		).not.toBeInTheDocument();
	});

	it("übergibt der Action einen Idempotenz-Schlüssel ($schluessel)", async () => {
		renderForm();

		pflichtFuellen();
		submitForm();
		const formData = await gesendeteFormData();

		// Hintergrund-Speichern: Der Schlüssel lässt Replays nach App-Neustart
		// deduplizieren (beansprucheAnfrage auf dem Server).
		expect(String(formData.get("$schluessel"))).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
		);
	});

	it("blockt vergangene Termine ohne Server-Rundreise", async () => {
		renderForm();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: kundeId },
		});
		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: standId },
		});
		fireEvent.click(screen.getByRole("button", { name: "Pick past date" }));
		submitForm();

		await waitFor(() => {
			expect(
				screen.getByText(
					"Geplantes Datum darf nicht in der Vergangenheit liegen.",
				),
			).toBeInTheDocument();
		});
		expect(createReservierungAction).not.toHaveBeenCalled();
	});

	it("zeigt Kundenfeldfehler aus dem Submit auch bei gewähltem Kunden", async () => {
		vi.mocked(createReservierungAction).mockResolvedValueOnce({
			errors: { plz: ["PLZ zwischen 1000 und 9999."] },
		} as never);
		renderForm();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: kundeId },
		});
		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: "__anlegen__" },
		});
		await waitFor(() => {
			expect(screen.getByLabelText("Name")).toBeInTheDocument();
		});

		submitForm();

		await waitFor(() => {
			expect(
				screen.getByText("PLZ zwischen 1000 und 9999."),
			).toBeInTheDocument();
		});
	});

	it("verhindert das Absenden der Reservierung, solange der Kunde angelegt wird", async () => {
		const kundeAnlage = Promise.withResolvers<never>();
		vi.mocked(createKundeAction).mockReturnValueOnce(
			kundeAnlage.promise as never,
		);
		renderForm();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: "__anlegen__" },
		});
		await waitFor(() => {
			expect(screen.getByLabelText("Name")).toBeInTheDocument();
		});
		fireEvent.click(screen.getByRole("button", { name: "Kunde anlegen" }));

		await waitFor(() => {
			expect(
				screen.getByRole("button", { name: "Reservierung anlegen" }),
			).toBeDisabled();
		});

		kundeAnlage.resolve({} as never);
		await waitFor(() => {
			expect(
				screen.getByRole("button", { name: "Reservierung anlegen" }),
			).toBeEnabled();
		});
	});

	it("sendet bei Doppelklick nur einmal", async () => {
		// Der Request bleibt offen: ein zweiter Klick darf keinen zweiten
		// (potentiell doppelten) Speicherversuch auslösen.
		const laufend = Promise.withResolvers<never>();
		vi.mocked(createReservierungAction).mockReturnValueOnce(
			laufend.promise as never,
		);
		renderForm();

		pflichtFuellen();
		// Während des Speicherns zeigt der Knopf „Speichert…“ – das Formular
		// also einmal greifen und zweimal abschicken.
		const form = screen
			.getByRole("button", { name: "Reservierung anlegen" })
			.closest("form")!;
		submitForm(form);
		submitForm(form);

		await waitFor(() => {
			expect(createReservierungAction).toHaveBeenCalledTimes(1);
		});

		laufend.resolve({ success: true } as never);
	});

	it("sendet den optional gewählten Verkauf mit", async () => {
		renderForm({ verkaeufe: [{ id: verkaufId, label: "Testverkauf" }] });

		pflichtFuellen();
		fireEvent.change(screen.getByLabelText("Verkauf (optional)"), {
			target: { value: verkaufId },
		});

		submitForm();
		const formData = await gesendeteFormData();

		expect(formData.get("verkauf_id")).toBe(verkaufId);
	});

	it("deckt das Inline-Kundenformular animiert auf und wählt den angelegten Kunden aus", async () => {
		vi.mocked(createKundeAction).mockResolvedValueOnce({
			success: true,
			kunde: { id: neuerKundeId, name: "Neue Familie" },
		} as never);
		renderForm();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: "__anlegen__" },
		});
		await waitFor(() => {
			expect(screen.getByLabelText("Name")).toBeInTheDocument();
		});
		// Aufdeck-Maske: der animierte Grid-Wrapper umschließt das Panel.
		const maske = document.querySelector(".animate-aufdecken");
		expect(maske).not.toBeNull();
		expect(maske?.querySelector(".overflow-clip")).not.toBeNull();
		fireEvent.change(screen.getByLabelText("Name"), {
			target: { value: "Neue Familie" },
		});
		fireEvent.change(screen.getByLabelText("Telefon"), {
			target: { value: "+43 664 1234567" },
		});
		fireEvent.change(screen.getByLabelText("PLZ"), {
			target: { value: "3100" },
		});
		fireEvent.change(screen.getByLabelText("Adresse"), {
			target: { value: "Hauptstraße 1" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Kunde anlegen" }));

		await waitFor(() => {
			expect(createKundeAction).toHaveBeenCalled();
		});
		// Inline-Anlage sendet nicht die Reservierung ab.
		await waitFor(() => {
			expect(screen.getByLabelText("Kunde")).toHaveValue(neuerKundeId);
		});
		expect(createReservierungAction).not.toHaveBeenCalled();
	});

	it("sendet beim „Reservierung anlegen“ den Inline-Kunden mit", async () => {
		const laufend = Promise.withResolvers<never>();
		vi.mocked(createReservierungAction).mockReturnValueOnce(
			laufend.promise as never,
		);
		const onSuccess = vi.fn();
		renderForm({ onSuccess });

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: "__anlegen__" },
		});
		await waitFor(() => {
			expect(screen.getByLabelText("Name")).toBeInTheDocument();
		});
		fireEvent.change(screen.getByLabelText("Name"), {
			target: { value: "Neue Familie" },
		});
		fireEvent.change(screen.getByLabelText("Telefon"), {
			target: { value: "+43 664 1234567" },
		});
		fireEvent.change(screen.getByLabelText("PLZ"), {
			target: { value: "3100" },
		});
		fireEvent.change(screen.getByLabelText("Adresse"), {
			target: { value: "Hauptstraße 1" },
		});
		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: standId },
		});
		fireEvent.click(screen.getByRole("button", { name: "Pick date" }));

		submitForm();
		const formData = await gesendeteFormData();

		// Ein Klick auf „Reservierung anlegen" schickt den neuen Kunden mit.
		expect(formData.get("neuer_kunde")).toBe("1");
		expect(formData.get("name")).toBe("Neue Familie");
		expect(formData.get("telefon")).toBe("+43 664 1234567");
		expect(formData.get("plz")).toBe("3100");
		expect(formData.get("adresse")).toBe("Hauptstraße 1");
		// Mit neuem Kunden bleibt der Submit blockierend: erst die Server-Antwort
		// liefert die Kunden-id für den Folgeschritt.
		expect(onSuccess).not.toHaveBeenCalled();
		laufend.resolve({ success: true } as never);
		await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
	});

	it("zeigt Feldfehler aus dem Reservierungs-Submit im Inline-Kundenformular", async () => {
		vi.mocked(createReservierungAction).mockResolvedValueOnce({
			errors: { plz: ["PLZ zwischen 1000 und 9999."] },
		} as never);
		renderForm();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: "__anlegen__" },
		});
		await waitFor(() => {
			expect(screen.getByLabelText("Name")).toBeInTheDocument();
		});

		submitForm();

		await waitFor(() => {
			expect(
				screen.getByText("PLZ zwischen 1000 und 9999."),
			).toBeInTheDocument();
		});
	});

	it("validiert das Inline-Kundenformular beim Tippen", () => {
		renderForm();

		fireEvent.change(screen.getByLabelText("Kunde"), {
			target: { value: "__anlegen__" },
		});

		const plz = screen.getByLabelText("PLZ");
		fireEvent.change(plz, { target: { value: "12" } });
		expect(screen.getByText("PLZ zwischen 1000 und 9999.")).toBeInTheDocument();

		fireEvent.change(plz, { target: { value: "3100" } });
		expect(
			screen.queryByText("PLZ zwischen 1000 und 9999."),
		).not.toBeInTheDocument();
	});

	it("nennt ungültige Kunden und Stände beim Namen", () => {
		expect(
			reservierungInsertSchema.shape.kunde_id.safeParse("").error?.issues[0]
				?.message,
		).toBe("Ungültiger Kunde.");
		expect(
			reservierungInsertSchema.shape.stand_id.safeParse("").error?.issues[0]
				?.message,
		).toBe("Ungültiger Stand.");
	});
});
