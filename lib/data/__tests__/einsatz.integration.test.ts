// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { createFixtures, getClient, hasSupabase } from "./test-utils";

const fixtures = createFixtures();

// Trigger 00058: der Stand mit den meisten Verkäufen je Profil und Tag.
// Jeder Test nutzt eigene Tage, weil alle dieselbe Profil-ID teilen.
describe.skipIf(!hasSupabase)("Einsatz aus Verkäufen (Trigger 00058)", () => {
	const als = (tag: string, stunde: number) =>
		`${tag}T${String(stunde).padStart(2, "0")}:00:00+01:00`;

	type VerkaufInsert = Database["public"]["Tables"]["tb_verkauf"]["Insert"];

	async function createVerkauf(overrides: Omit<VerkaufInsert, "preis_gesamt">) {
		const { data, error } = await getClient()
			.from("tb_verkauf")
			.insert({ preis_gesamt: 10, ...overrides })
			.select()
			.single();
		if (error) throw error;
		fixtures.track("tb_verkauf", data.id);
		return data;
	}

	async function leseEinsatz(von: string) {
		const profilId = await fixtures.getProfilId();
		const { data } = await getClient()
			.from("tb_einsatz")
			.select("id, stand_id, bis, saison_id")
			.eq("profil_id", profilId)
			.eq("von", von)
			.maybeSingle();
		// Trigger-Zeilen selbst fürs Cleanup vormerken (nachAll löscht Verkäufe
		// zuerst, der Trigger entfernt dann ohnehin die leeren Tage).
		if (data) fixtures.track("tb_einsatz", data.id);
		return data;
	}

	it("schreibt den häufigsten Stand des Verkaufstages", async () => {
		const tag = "2027-03-05";
		const saison = await fixtures.createSaison();
		const profilId = await fixtures.getProfilId();
		const standA = await fixtures.createStand();
		const standB = await fixtures.createStand();

		await createVerkauf({
			saison_id: saison.id,
			stand_id: standA.id,
			profil_id: profilId,
			verkauft_am: als(tag, 10),
		});
		expect((await leseEinsatz(tag))?.stand_id).toBe(standA.id);

		await createVerkauf({
			saison_id: saison.id,
			stand_id: standB.id,
			profil_id: profilId,
			verkauft_am: als(tag, 11),
		});
		await createVerkauf({
			saison_id: saison.id,
			stand_id: standB.id,
			profil_id: profilId,
			verkauft_am: als(tag, 12),
		});

		const einsatz = await leseEinsatz(tag);
		expect(einsatz?.stand_id).toBe(standB.id);
		expect(einsatz?.bis).toBe(tag);
		expect(einsatz?.saison_id).toBe(saison.id);
	});

	it("entfernt den Einsatz, wenn der letzte Verkauf des Tages entfällt", async () => {
		const tag = "2027-03-06";
		const saison = await fixtures.createSaison();
		const profilId = await fixtures.getProfilId();
		const stand = await fixtures.createStand();
		const verkauf = await createVerkauf({
			saison_id: saison.id,
			stand_id: stand.id,
			profil_id: profilId,
			verkauft_am: als(tag, 9),
		});

		expect((await leseEinsatz(tag))?.stand_id).toBe(stand.id);

		const { error } = await getClient()
			.from("tb_verkauf")
			.delete()
			.eq("id", verkauf.id);
		if (error) throw error;
		expect(await leseEinsatz(tag)).toBeNull();
	});

	it("zieht den alten Tag nach, wenn ein Verkauf den Tag wechselt", async () => {
		const tag = "2027-03-07";
		const neuTag = "2027-03-08";
		const saison = await fixtures.createSaison();
		const profilId = await fixtures.getProfilId();
		const stand = await fixtures.createStand();
		const verkauf = await createVerkauf({
			saison_id: saison.id,
			stand_id: stand.id,
			profil_id: profilId,
			verkauft_am: als(tag, 8),
		});

		expect((await leseEinsatz(tag))?.stand_id).toBe(stand.id);

		const { error } = await getClient()
			.from("tb_verkauf")
			.update({ verkauft_am: als(neuTag, 10) })
			.eq("id", verkauf.id);
		if (error) throw error;

		expect(await leseEinsatz(tag)).toBeNull();
		expect((await leseEinsatz(neuTag))?.stand_id).toBe(stand.id);
	});

	it("fasst aufeinanderfolgende Tage am selben Stand zusammen", async () => {
		const saison = await fixtures.createSaison();
		const profilId = await fixtures.getProfilId();
		const stand = await fixtures.createStand();
		const andererStand = await fixtures.createStand();

		await createVerkauf({
			saison_id: saison.id,
			stand_id: stand.id,
			profil_id: profilId,
			verkauft_am: als("2027-04-01", 10),
		});
		await createVerkauf({
			saison_id: saison.id,
			stand_id: stand.id,
			profil_id: profilId,
			verkauft_am: als("2027-04-02", 11),
		});

		const zeitraum = await leseEinsatz("2027-04-01");
		expect(zeitraum?.stand_id).toBe(stand.id);
		expect(zeitraum?.bis).toBe("2027-04-02");
		// Kein eigener Zeilenstart am Folgetag – der Tag liegt im Zeitraum.
		expect(await leseEinsatz("2027-04-02")).toBeNull();

		// Lücke am 03., anderer Stand am 05.: je eigener Zeitraum.
		await createVerkauf({
			saison_id: saison.id,
			stand_id: stand.id,
			profil_id: profilId,
			verkauft_am: als("2027-04-04", 12),
		});
		await createVerkauf({
			saison_id: saison.id,
			stand_id: andererStand.id,
			profil_id: profilId,
			verkauft_am: als("2027-04-05", 13),
		});

		expect((await leseEinsatz("2027-04-04"))?.bis).toBe("2027-04-04");
		const folgetag = await leseEinsatz("2027-04-05");
		expect(folgetag?.stand_id).toBe(andererStand.id);
		expect(folgetag?.bis).toBe("2027-04-05");
	});
});
