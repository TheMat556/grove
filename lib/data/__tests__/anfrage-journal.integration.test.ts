// @vitest-environment node
import { afterAll, describe, expect, it } from "vitest";
import { getClient, hasSupabase, uid } from "./test-utils";

const praefix = `test-anfrage-${uid()}`;

/**
 * Idempotenz-Schlüssel für Formular-Submits (siehe lib/data/anfrage-journal.ts):
 * Ein Replay nach App-Neustart erkennt bereits ausgeführte Writes am Unique-PK
 * und verhindert so Doppelspeicherungen.
 */
describe.skipIf(!hasSupabase)("tb_anfrage_journal (Idempotenz)", () => {
	afterAll(async () => {
		const { error } = await getClient()
			.from("tb_anfrage_journal")
			.delete()
			.like("schluessel", `${praefix}%`);
		expect(error).toBeNull();
	});

	it("erkennt bereits beanspruchte Schlüssel (Unique-PK, 23505)", async () => {
		const schluessel = `${praefix}-a`;
		const supabase = getClient();

		const { error: erster } = await supabase
			.from("tb_anfrage_journal")
			.insert({ schluessel });
		expect(erster).toBeNull();

		// Gleiches Replay desselben Submits -> Unique-Verstoß statt Doppeleintrag.
		const { error: zweiter } = await supabase
			.from("tb_anfrage_journal")
			.insert({ schluessel });
		expect(zweiter?.code).toBe("23505");
	});

	it("macht freigegebene Schlüssel wieder beanspruchbar (Retry)", async () => {
		const schluessel = `${praefix}-b`;
		const supabase = getClient();

		await supabase.from("tb_anfrage_journal").insert({ schluessel });

		// Freigeben nach fehlgeschlagenem Write: der Retry muss durchkönnen.
		const { error: loeschen } = await supabase
			.from("tb_anfrage_journal")
			.delete()
			.eq("schluessel", schluessel);
		expect(loeschen).toBeNull();

		const { error: erneut } = await supabase
			.from("tb_anfrage_journal")
			.insert({ schluessel });
		expect(erneut).toBeNull();
	});

	it("löscht alte Schlüssel direkt (Aufräumen ohne RPC)", async () => {
		const schluessel = `${praefix}-alt`;
		const supabase = getClient();

		await supabase.from("tb_anfrage_journal").insert({
			schluessel,
			erstellt_am: new Date(Date.now() - 40 * 86400000).toISOString(),
		});

		// Aufräumen wie in beansprucheOderSkip(): direkter Delete über
		// service_role, nur Schlüssel vor der 30-Tage-Grenze.
		const { error } = await supabase
			.from("tb_anfrage_journal")
			.delete()
			.lt("erstellt_am", new Date(Date.now() - 30 * 86400000).toISOString());
		expect(error).toBeNull();

		const { data } = await supabase
			.from("tb_anfrage_journal")
			.select("schluessel")
			.eq("schluessel", schluessel);
		expect(data).toHaveLength(0);
	});
});
