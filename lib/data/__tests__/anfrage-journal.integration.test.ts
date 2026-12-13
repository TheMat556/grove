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

	it("unterscheidet offene von abgeschlossenen Beanspruchungen", async () => {
		const schluessel = `${praefix}-offen`;
		const supabase = getClient();

		// Vor dem Write: beansprucht, aber nicht abgeschlossen.
		await supabase.from("tb_anfrage_journal").insert({ schluessel });
		const { data: offen } = await supabase
			.from("tb_anfrage_journal")
			.select("abgeschlossen")
			.eq("schluessel", schluessel)
			.single();
		expect(offen?.abgeschlossen).toBe(false);

		// Nach erfolgreichem Write wird abgeschlossen: Replay meldet Erfolg.
		await supabase
			.from("tb_anfrage_journal")
			.update({ abgeschlossen: true })
			.eq("schluessel", schluessel);
		const { data: fertig } = await supabase
			.from("tb_anfrage_journal")
			.select("abgeschlossen")
			.eq("schluessel", schluessel)
			.single();
		expect(fertig?.abgeschlossen).toBe(true);
	});

	it("löscht alte, abgeschlossene Schlüssel (Aufräumen ohne RPC)", async () => {
		const alt = `${praefix}-alt`;
		const offen = `${praefix}-alt-offen`;
		const supabase = getClient();
		const vor40Tagen = new Date(Date.now() - 40 * 86400000).toISOString();

		await supabase.from("tb_anfrage_journal").insert([
			{ schluessel: alt, erstellt_am: vor40Tagen, abgeschlossen: true },
			// Offene Beanspruchung: einziger Nachweis eines laufenden Writes.
			{ schluessel: offen, erstellt_am: vor40Tagen, abgeschlossen: false },
		]);

		// Aufräumen wie in beansprucheAnfrage(): direkter Delete über
		// service_role, nur abgeschlossene Schlüssel vor der 30-Tage-Grenze.
		const { error } = await supabase
			.from("tb_anfrage_journal")
			.delete()
			.eq("abgeschlossen", true)
			.lt("erstellt_am", new Date(Date.now() - 30 * 86400000).toISOString());
		expect(error).toBeNull();

		const { data } = await supabase
			.from("tb_anfrage_journal")
			.select("schluessel")
			.like("schluessel", `${praefix}-alt%`);
		expect(data?.map((zeile) => zeile.schluessel)).toEqual([offen]);
	});
});
