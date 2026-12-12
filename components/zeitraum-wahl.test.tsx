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

vi.mock("@/components/ui/popover", () => ({
	Popover: ({ children }: { children: ReactNode }) => <>{children}</>,
	PopoverTrigger: ({
		render: element,
		children,
	}: {
		render: ReactElement;
		children: ReactNode;
	}) => cloneElement(element, {}, children),
	PopoverContent: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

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
