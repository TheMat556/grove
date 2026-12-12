import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { PreisProMeterVerkauf } from "@/lib/preis-pro-meter";
import { toIsoDate } from "@/lib/saison";

vi.mock("@/components/ui/select", async () =>
	(await import("@/test/select-mock")).mockSelect(),
);

import { PreisProBaumCard } from "./preis-karten";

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

describe("PreisProBaumCard", () => {
	it("zeigt standardmäßig die letzte Woche und filtert per Zeitraum-Select", () => {
		render(
			<PreisProBaumCard
				verkaeufe={[
					baumVerkauf(heute, 2, 50),
					baumVerkauf(vorZehnTagen, 2, 40),
				]}
			/>,
		);

		// Letzte Woche: nur der heutige Tag mit einem Baum zu 50 €.
		expect(screen.getAllByRole("row")).toHaveLength(3);
		expect(screen.getByRole("cell", { name: /50,00/ })).toBeInTheDocument();
		expect(
			screen.queryByRole("cell", { name: /40,00/ }),
		).not.toBeInTheDocument();

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "gesamt" },
		});

		// Gesamte Saison: beide Verkaufstage.
		expect(screen.getAllByRole("row")).toHaveLength(4);
		expect(screen.getByRole("cell", { name: /40,00/ })).toBeInTheDocument();
	});

	it("mittelt den Baumpreis im Kopf über alle Bäume der Saison", () => {
		render(
			<PreisProBaumCard
				verkaeufe={[
					baumVerkauf(heute, 2, 10),
					baumVerkauf(heute, 2, 20),
					baumVerkauf(heute, 3, 30),
				]}
			/>,
		);

		// (10 € + 20 € + 30 €) ÷ 3 Bäume = 20 € an einem Verkaufstag.
		expect(
			screen.getByText(/Ø 20,00 € pro Baum an 1 Verkaufstag/),
		).toBeInTheDocument();
	});

	it("zeigt Summen und Ø der ganzen Saison am Tabellenende", () => {
		render(
			<PreisProBaumCard
				verkaeufe={[
					baumVerkauf(heute, 2, 10),
					baumVerkauf(heute, 2, 20),
					baumVerkauf(heute, 3, 30),
				]}
			/>,
		);

		const fuss = within(screen.getByText("Saison gesamt").closest("tr")!);
		expect(fuss.getByText("3")).toBeInTheDocument();
		expect(fuss.getByText(/20,00/)).toBeInTheDocument();
	});

	it("zeigt einen Hinweis, wenn die Saison keine Baumverkäufe hat", () => {
		render(<PreisProBaumCard verkaeufe={[]} />);

		expect(
			screen.getByText("Keine Baumverkäufe in dieser Saison."),
		).toBeInTheDocument();
		expect(
			screen.queryByText("Keine Baumverkäufe in diesem Zeitraum."),
		).not.toBeInTheDocument();
	});

	it("zeigt die Saison-Kennzahl auch ohne Verkäufe im Zeitraum", () => {
		render(<PreisProBaumCard verkaeufe={[baumVerkauf(vorZehnTagen, 2, 40)]} />);

		expect(screen.getByText(/Ø 40,00 € pro Baum/)).toBeInTheDocument();
		expect(
			screen.getByText("Keine Baumverkäufe in diesem Zeitraum."),
		).toBeInTheDocument();
	});
});
