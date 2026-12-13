import { fireEvent, render, screen } from "@testing-library/react";
import {
	cloneElement,
	type ReactElement,
	type ReactNode,
	useState,
} from "react";
import { describe, expect, it, vi } from "vitest";
import { toIsoDate } from "@/lib/saison";
import { type Zeitraum, zeitraumGrenzen } from "@/lib/umsatz";

vi.mock("@/components/ui/select", async () =>
	(await import("@/test/select-mock")).mockSelect(),
);

vi.mock("@/components/ui/popover", async () => {
	// Öffnen/Schließen durchreichen, damit der Editor wie im Browser bedienbar ist.
	const { createContext, useContext } = await import("react");
	const Kontext = createContext<(offen: boolean) => void>(() => {});

	return {
		Popover: ({
			children,
			onOpenChange,
		}: {
			children: ReactNode;
			onOpenChange?: (offen: boolean) => void;
		}) => (
			<Kontext.Provider value={onOpenChange ?? (() => {})}>
				{children}
			</Kontext.Provider>
		),
		PopoverTrigger: ({
			render: element,
			children,
		}: {
			render: ReactElement;
			children: ReactNode;
		}) => {
			const onOpenChange = useContext(Kontext);
			return cloneElement(
				element as ReactElement<{ onClick?: () => void }>,
				{ onClick: () => onOpenChange(true) },
				children,
			);
		},
		PopoverContent: ({ children }: { children: ReactNode }) => <>{children}</>,
	};
});

import { ZeitraumWahl } from "./zeitraum-wahl";

/** Wie in den Karten: die Auswahl wird vom Elternteil gehalten. */
function Wahl({ onChange }: { onChange: (wert: Zeitraum) => void }) {
	const [wert, setWert] = useState<Zeitraum>("woche");
	return (
		<ZeitraumWahl
			wert={wert}
			onWertChange={(naechster) => {
				setWert(naechster);
				onChange(naechster);
			}}
		/>
	);
}

describe("ZeitraumWahl", () => {
	it("meldet eine Vorlage aus dem Select", () => {
		const onChange = vi.fn();
		render(<Wahl onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "gesamt" },
		});

		expect(onChange).toHaveBeenCalledWith("gesamt");
	});

	it("startet einen freien Zeitraum mit der letzten Woche", () => {
		const onChange = vi.fn();
		render(<Wahl onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "frei" },
		});

		expect(onChange).toHaveBeenCalledWith({
			von: zeitraumGrenzen("woche").von,
			bis: toIsoDate(new Date()),
		});
	});

	it("übernimmt einen frei gewählten Bereich", () => {
		const onChange = vi.fn();
		render(<Wahl onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "frei" },
		});
		fireEvent.change(screen.getByLabelText("Von"), {
			target: { value: "2026-11-01" },
		});
		fireEvent.change(screen.getByLabelText("Bis"), {
			target: { value: "2026-11-10" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Übernehmen" }));

		expect(onChange).toHaveBeenLastCalledWith({
			von: "2026-11-01",
			bis: "2026-11-10",
		});
	});

	it("verwirft abgebrochene Eingaben beim nächsten Öffnen", () => {
		const onChange = vi.fn();
		render(<Wahl onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "frei" },
		});
		fireEvent.change(screen.getByLabelText("Von"), {
			target: { value: "2026-11-01" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));

		// Erneutes Öffnen zeigt den gültigen Bereich, nicht die verworfenen Daten.
		fireEvent.click(
			screen.getByRole("button", { name: "Zeitraum bearbeiten" }),
		);
		expect(screen.getByLabelText("Von")).toHaveValue(
			zeitraumGrenzen("woche").von,
		);
		expect(screen.getByLabelText("Bis")).toHaveValue(toIsoDate(new Date()));

		// Übernehmen schreibt daher den gültigen Bereich fort.
		fireEvent.click(screen.getByRole("button", { name: "Übernehmen" }));
		expect(onChange).toHaveBeenLastCalledWith({
			von: zeitraumGrenzen("woche").von,
			bis: toIsoDate(new Date()),
		});
	});

	it("sperrt ein Ende vor dem Anfang", () => {
		const onChange = vi.fn();
		render(<Wahl onChange={onChange} />);

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "frei" },
		});
		fireEvent.change(screen.getByLabelText("Von"), {
			target: { value: "2026-11-10" },
		});
		fireEvent.change(screen.getByLabelText("Bis"), {
			target: { value: "2026-11-01" },
		});

		expect(screen.getByRole("button", { name: "Übernehmen" })).toBeDisabled();
		expect(
			screen.getByText("Das Ende muss am oder nach dem Anfang liegen."),
		).toBeInTheDocument();
	});
});
