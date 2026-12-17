// @vitest-environment node
import { afterAll, describe, expect, it } from "vitest";
import { istAnfrageKonflikt } from "@/lib/data/anfrage-schutz";
import { kundeInsertSchema } from "@/lib/schemas/kunde";
import { createTestCrud, getClient, hasSupabase, uid } from "./test-utils";

const crud = createTestCrud({
	table: "tb_kunde",
	insertSchema: kundeInsertSchema,
	labels: { singular: "Kunde", plural: "Kunden" },
});

const createdIds: string[] = [];

afterAll(async () => {
	if (createdIds.length > 0) {
		const { error } = await getClient()
			.from("tb_kunde")
			.delete()
			.in("id", createdIds);
		if (error) throw error;
	}
});

function neuerKunde() {
	return {
		name: `Idempotenz ${uid()}`,
		telefon: "+49 664 1234567",
		plz: "3100",
		adresse: `Teststraße ${uid()}`,
		ist_firma: false,
	};
}

describe.skipIf(!hasSupabase)("Anfrage-Schutz (Idempotenz + Version)", () => {
	it("legt mit demselben Schlüssel nur einen Datensatz an", async () => {
		const schluessel = `test-${uid()}`;
		const input = neuerKunde();

		const erster = await crud.create(input, { schluessel });
		createdIds.push(erster.id);
		const zweiter = await crud.create(input, { schluessel });

		expect(zweiter.id).toBe(erster.id);
		const { data, error } = await getClient()
			.from("tb_kunde")
			.select("id")
			.eq("erstellt_schluessel", schluessel);
		expect(error).toBeNull();
		expect(data).toHaveLength(1);
	});

	it("wiederholt einen ausgeführten Update-Request ohne erneutes Schreiben", async () => {
		const kunde = await crud.create(neuerKunde());
		createdIds.push(kunde.id);
		expect(kunde.version).toBe(1);
		const schluessel = `test-${uid()}`;

		const erster = await crud.update(
			kunde.id,
			{ name: "Neu" },
			{ schluessel, version: kunde.version },
		);
		expect(erster.name).toBe("Neu");
		expect(erster.version).toBe(2);

		const replay = await crud.update(
			kunde.id,
			{ name: "Neu" },
			{ schluessel, version: kunde.version },
		);
		expect(replay.version).toBe(2);
	});

	it("lehnt ein veraltetes Update ab und überschreibt neuere Werte nicht", async () => {
		const kunde = await crud.create(neuerKunde());
		createdIds.push(kunde.id);

		const neuer = await crud.update(
			kunde.id,
			{ name: "Neuer Wert" },
			{ schluessel: `test-${uid()}`, version: kunde.version },
		);
		expect(neuer.version).toBe(2);

		let fehler: unknown;
		try {
			await crud.update(
				kunde.id,
				{ name: "Alter Wert" },
				{ schluessel: `test-${uid()}`, version: kunde.version },
			);
		} catch (e) {
			fehler = e;
		}
		expect(istAnfrageKonflikt(fehler)).toBe(true);

		const { data } = await getClient()
			.from("tb_kunde")
			.select("name, version")
			.eq("id", kunde.id)
			.single();
		expect(data).toEqual({ name: "Neuer Wert", version: 2 });
	});
});
