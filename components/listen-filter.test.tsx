import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ replace }),
	usePathname: () => "/protected/produkte",
}));

import { ListenFilter, type ListenFilterProps } from "./listen-filter";

const definitionen = [
	{
		key: "art",
		label: "Art",
		optionen: [
			{ value: "Baum", label: "Baum", anzahl: 2 },
			{ value: "Kreuz", label: "Kreuz", anzahl: 1 },
		],
	},
];

const standardProps: ListenFilterProps = {
	q: "",
	platzhalter: "Produkte durchsuchen…",
	definitionen,
	aktiv: { art: [] },
	treffer: 3,
	gesamt: 3,
};

function rendere(props: Partial<ListenFilterProps> = {}) {
	return render(<ListenFilter {...standardProps} {...props} />);
}

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	vi.useRealTimers();
	replace.mockClear();
});

describe("ListenFilter", () => {
	it("zeigt Platzhalter, Filter-Button und Gesamtzahl", () => {
		rendere();

		expect(
			screen.getByRole("textbox", { name: "Produkte durchsuchen…" }),
		).toBeInTheDocument();
		expect(screen.getByRole("button", { name: /Filter/ })).toBeInTheDocument();
		expect(screen.getByText("3 Einträge")).toBeInTheDocument();
	});

	it("schreibt die Suche entprellt in die URL", () => {
		rendere();

		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "tanne" },
		});

		expect(replace).not.toHaveBeenCalled();

		act(() => {
			vi.advanceTimersByTime(300);
		});

		expect(replace).toHaveBeenCalledWith("/protected/produkte?q=tanne", {
			scroll: false,
		});
	});

	it("sucht bei Enter sofort", () => {
		rendere();

		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "tanne" },
		});
		fireEvent.submit(screen.getByRole("form", { name: "Suchen" }));

		expect(replace).toHaveBeenCalledWith("/protected/produkte?q=tanne", {
			scroll: false,
		});
	});

	it("leert die Suche über das X und behält Filter", () => {
		rendere({ q: "tanne", aktiv: { art: ["Baum"] }, treffer: 1 });

		fireEvent.click(screen.getByRole("button", { name: "Suche leeren" }));

		expect(replace).toHaveBeenCalledWith("/protected/produkte?art=Baum", {
			scroll: false,
		});
	});

	it("zeigt Trefferzahl bei aktiver Suche", () => {
		rendere({ q: "tanne", treffer: 1 });

		expect(screen.getByText("1 von 3")).toBeInTheDocument();
	});

	it("zeigt die Anzahl aktiver Filter am Button", () => {
		rendere({ aktiv: { art: ["Baum", "Kreuz"] }, treffer: 3 });

		const filterButton = screen.getByRole("button", { name: /Filter/ });
		expect(within(filterButton).getByText("2")).toBeInTheDocument();
	});

	it("verwirft eine offene Suche, wenn von außen ein neuer Begriff kommt", () => {
		const { rerender } = rendere({ q: "" });

		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "tanne" },
		});
		rerender(<ListenFilter {...standardProps} q="fichte" />);

		act(() => {
			vi.advanceTimersByTime(300);
		});

		expect(replace).not.toHaveBeenCalled();
		expect(screen.getByRole("textbox")).toHaveValue("fichte");
	});

	it("übernimmt einen neuen Suchbegriff von außen (z. B. Zurück-Navigation)", () => {
		const { rerender } = rendere({ q: "tanne" });

		rerender(<ListenFilter {...standardProps} q="fichte" />);

		expect(screen.getByRole("textbox")).toHaveValue("fichte");
	});
});
