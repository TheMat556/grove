import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { VerkaufMitDetails } from "@/lib/data/verkauf";
import { toIsoDate } from "@/lib/saison";

vi.mock("@/components/ui/select", async () =>
	(await import("@/test/select-mock")).mockSelect(),
);

import { PreisProMeterCard } from "./preis-pro-meter";

const heute = toIsoDate(new Date());
const vorZehnTagen = toIsoDate(new Date(Date.now() - 10 * 86_400_000));

/** Baumverkauf: eine Position mit Höhe in Metern und Einzelpreis in Euro. */
function baumVerkauf(isoTag: string, meter: number, preis: number) {
	return {
		verkauft_am: `${isoTag}T10:00:00Z`,
		positionen: [
			{
				menge: 1,
				einzelpreis: preis,
				hoehe_cm: meter * 100,
				produkt: { art: "Baum" },
			},
		],
	} as unknown as VerkaufMitDetails;
}

describe("PreisProMeterCard", () => {
	it("zeigt standardmäßig die letzte Woche und filtert per Zeitraum-Select", () => {
		render(
			<PreisProMeterCard
				verkaeufe={[
					baumVerkauf(heute, 2, 50),
					baumVerkauf(vorZehnTagen, 2, 40),
				]}
			/>,
		);

		// Letzte Woche: nur der heutige Tag (50 € / 2 m = 25 €/m).
		expect(screen.getAllByRole("row")).toHaveLength(2);
		expect(screen.getByRole("cell", { name: /25,00/ })).toBeInTheDocument();
		expect(
			screen.queryByRole("cell", { name: /20,00/ }),
		).not.toBeInTheDocument();

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "gesamt" },
		});

		// Gesamte Saison: beide Verkaufstage (40 € / 2 m = 20 €/m).
		expect(screen.getAllByRole("row")).toHaveLength(3);
		expect(screen.getByRole("cell", { name: /20,00/ })).toBeInTheDocument();
	});

	it("zeigt einen Hinweis, wenn der Zeitraum keine Baumverkäufe hat", () => {
		render(<PreisProMeterCard verkaeufe={[]} />);

		expect(
			screen.getByText("Keine Baumverkäufe in diesem Zeitraum."),
		).toBeInTheDocument();
	});
});
