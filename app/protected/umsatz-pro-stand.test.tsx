import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { toIsoDate } from "@/lib/saison";
import type { UmsatzVerkauf } from "@/lib/umsatz";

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

import { UmsatzProStandCard } from "./umsatz-pro-stand";

const heute = toIsoDate(new Date());
const vorFuenfTagen = toIsoDate(new Date(Date.now() - 5 * 86_400_000));

const verkaeufe: UmsatzVerkauf[] = [
	{
		stand_id: "a",
		stand: "Heute-Stand",
		verkauft_am: `${heute}T10:00:00Z`,
		preis_gesamt: 100,
	},
	{
		stand_id: "b",
		stand: "Wochen-Stand",
		verkauft_am: `${vorFuenfTagen}T10:00:00Z`,
		preis_gesamt: 200,
	},
];

describe("UmsatzProStandCard", () => {
	it("zeigt standardmäßig die letzte Woche und filtert per Select", () => {
		render(<UmsatzProStandCard verkaeufe={verkaeufe} />);

		expect(screen.getByText("Wochen-Stand")).toBeInTheDocument();
		expect(screen.getByText("Heute-Stand")).toBeInTheDocument();

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "heute" },
		});

		expect(screen.getByText("Heute-Stand")).toBeInTheDocument();
		expect(screen.queryByText("Wochen-Stand")).not.toBeInTheDocument();
	});

	it("zeigt einen Hinweis, wenn der Zeitraum keine Verkäufe hat", () => {
		render(<UmsatzProStandCard verkaeufe={[]} />);

		expect(
			screen.getByText("Keine Verkäufe in diesem Zeitraum."),
		).toBeInTheDocument();
	});
});
