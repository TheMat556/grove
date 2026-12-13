import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { toIsoDate } from "@/lib/saison";
import type { StatistikVerkauf } from "@/lib/umsatz";

vi.mock("@/components/ui/select", async () =>
	(await import("@/test/select-mock")).mockSelect(),
);

import { StatistikKarte } from "./statistik-karte";

const heute = toIsoDate(new Date());
// Kalendertage, keine 24h-Offsets: sonst verschiebt die Zeitumstellung den Tag.
const zehnTageFrueher = new Date(`${heute}T00:00:00Z`);
zehnTageFrueher.setUTCDate(zehnTageFrueher.getUTCDate() - 10);
const vorZehnTagen = toIsoDate(zehnTageFrueher);

const verkaeufe: StatistikVerkauf[] = [
	{ verkauft_am: `${heute}T10:00:00Z`, preis_gesamt: 100, baeume: 2 },
	{ verkauft_am: `${vorZehnTagen}T10:00:00Z`, preis_gesamt: 999, baeume: 5 },
];

function diagramm() {
	return screen.getByRole("img", { name: /Tagesverlauf/ });
}

/** Messpunkte je Linie (eine Linie für Bäume, eine für den Umsatz). */
function linien() {
	return [...diagramm().querySelectorAll("polyline")].map(
		(linie) => linie.getAttribute("points")?.split(" ").length,
	);
}

describe("StatistikKarte", () => {
	it("zeigt zwei Achsen und Datenlabels der letzten Woche", () => {
		render(<StatistikKarte verkaeufe={verkaeufe} />);

		// Ein Diagramm, zwei Linien mit je sieben Kalendertagen.
		expect(linien()).toEqual([7, 7]);
		// Schattierung unter beiden Linien.
		const flaechen = [...diagramm().querySelectorAll("polygon")];
		expect(flaechen).toHaveLength(2);
		for (const flaeche of flaechen) {
			expect(flaeche.getAttribute("fill")).toMatch(/^url\(#.+\)$/);
		}

		// Beide Achsen sind beschriftet: links Bäume, rechts Umsatz.
		expect(screen.getByText("Bäume")).toBeInTheDocument();
		expect(screen.getByText("Umsatz (€)")).toBeInTheDocument();

		// Datenlabel am Punkt (100 €) und Achsenwert (oberer Tick 100 €).
		expect(screen.getAllByText(/^100\s*€$/)).toHaveLength(2);
		// Der Verkauf außerhalb der Woche taucht nicht auf.
		expect(screen.queryByText("999 €")).not.toBeInTheDocument();
	});

	it("zeigt nach dem Umschalten auf die Saison alle Verkaufstage", () => {
		render(<StatistikKarte verkaeufe={verkaeufe} />);

		fireEvent.change(screen.getByLabelText("Zeitraum"), {
			target: { value: "gesamt" },
		});

		// Vom ersten Verkaufstag bis heute lückenlos.
		expect(linien()).toEqual([11, 11]);
		// Datenlabel am Punkt (999 €) und Achsenwert (oberer Tick 999 €).
		expect(screen.getAllByText("999 €")).toHaveLength(2);
	});

	it("zeigt einen Hinweis, wenn der Zeitraum keine Verkäufe hat", () => {
		render(<StatistikKarte verkaeufe={[]} />);

		expect(
			screen.getByText("Keine Verkäufe in diesem Zeitraum."),
		).toBeInTheDocument();
		expect(screen.queryByRole("img", { name: /Tagesverlauf/ })).toBeNull();
	});
});
