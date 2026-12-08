import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

const { push } = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
	useRouter: () => ({ push }),
	usePathname: () => "/protected",
	useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/components/ui/select", async () => {
	const { createElement, Children, isValidElement } = await import("react");
	return {
		Select({
			items = [],
			value,
			onValueChange,
			children,
		}: {
			items?: ReadonlyArray<{ value: string; label: ReactNode }>;
			value?: string | null;
			onValueChange?: (value: string) => void;
			children?: ReactNode;
		}) {
			const trigger = Children.toArray(children).find(
				(kid) =>
					isValidElement(kid) &&
					!!(kid as ReactElement<{ "aria-label"?: string }>).props[
						"aria-label"
					],
			) as ReactElement<{ "aria-label"?: string }> | undefined;
			return createElement(
				"select",
				{
					"aria-label": trigger?.props["aria-label"],
					value: value ?? undefined,
					onChange: (event: { target: { value: string } }) =>
						onValueChange?.(event.target.value),
				},
				items.map((item) =>
					createElement(
						"option",
						{ key: item.value, value: item.value },
						item.label,
					),
				),
			);
		},
		SelectTrigger: () => null,
		SelectContent: () => null,
		SelectItem: () => null,
		SelectValue: () => null,
	};
});

import { DashboardStandFilter } from "./dashboard-stand-filter";

const staende = [
	{ id: "a", bezeichnung: "Stand A" },
	{ id: "b", bezeichnung: "Stand B" },
];

describe("DashboardStandFilter", () => {
	it("setzt den Stand als URL-Parameter und entfernt ihn bei 'Alle Stände'", () => {
		const { rerender } = render(<DashboardStandFilter staende={staende} />);

		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: "b" },
		});
		expect(push).toHaveBeenLastCalledWith("/protected?stand=b");

		// URL-Sprung rendert den Server neu mit dem gewählten Stand.
		rerender(<DashboardStandFilter staende={staende} selectedId="b" />);

		fireEvent.change(screen.getByLabelText("Stand"), {
			target: { value: "alle" },
		});
		expect(push).toHaveBeenLastCalledWith("/protected");
	});

	it("zeigt den aktuell gefilterten Stand an", () => {
		render(<DashboardStandFilter staende={staende} selectedId="b" />);

		expect(screen.getByLabelText("Stand")).toHaveValue("b");
	});
});
