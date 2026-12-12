import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PreisProMeterVerkauf } from "@/lib/preis-pro-meter";
import { toIsoDate } from "@/lib/saison";

vi.mock("@/components/ui/select", async () =>
	(await import("@/test/select-mock")).mockSelect(),
);

import { PreisProMeterCard } from "./preis-karten";

const heute = toIsoDate(new Date());
const vorZehnTagen = toIsoDate(new Date(Date.now() - 10 * 86_400_000));

/** Baumverkauf: eine Position mit Höhe in Metern und Einzelpreis in Euro. */
function baumVerkauf(
	isoTag: string,
	meter: number,
	preis: number,
): PreisProMeterVerkauf {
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
	};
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
		expect(screen.getAllByRole("row")).toHaveLength(3);
		expect(screen.getByRole("cell", { name: /25,00/ })).toBeInTheDocument();
		expect(
			screen.queryByRole("cell", { name: /20,00/ }),
		).not.toBeInTheDocument();

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "gesamt" },
		});

		// Gesamte Saison: beide Verkaufstage (40 € / 2 m = 20 €/m).
		expect(screen.getAllByRole("row")).toHaveLength(4);
		expect(screen.getByRole("cell", { name: /20,00/ })).toBeInTheDocument();
	});

	it("zeigt Summen und Ø der ganzen Saison am Tabellenende", () => {
		render(
			<PreisProMeterCard
				verkaeufe={[
					baumVerkauf(heute, 2, 50),
					baumVerkauf(vorZehnTagen, 2, 40),
				]}
			/>,
		);

		// Letzte Woche zeigt nur den heutigen Tag; der Fuß rechnet über die Saison.
		const fuss = within(screen.getByText("Saison gesamt").closest("tr")!);
		expect(fuss.getByText("2")).toBeInTheDocument();
		expect(fuss.getByText("4,0")).toBeInTheDocument();
		expect(fuss.getByText(/22,50/)).toBeInTheDocument();
	});

	it("zeigt die Saison-Kennzahl im Kopf, auch wenn der Zeitraum keine Verkäufe hat", () => {
		render(
			<PreisProMeterCard verkaeufe={[baumVerkauf(vorZehnTagen, 2, 40)]} />,
		);

		expect(screen.getByText(/Über die Saison: Ø 20,00/)).toBeInTheDocument();
		expect(
			screen.getByText("Keine Baumverkäufe in diesem Zeitraum."),
		).toBeInTheDocument();
	});

	it("zeigt einen Hinweis, wenn die Saison keine Baumverkäufe hat", () => {
		render(<PreisProMeterCard verkaeufe={[]} />);

		expect(
			screen.getByText("Keine Baumverkäufe in dieser Saison."),
		).toBeInTheDocument();
		expect(
			screen.queryByText("Keine Baumverkäufe in diesem Zeitraum."),
		).not.toBeInTheDocument();
	});
});
