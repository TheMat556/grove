// @vitest-environment node
import { describe, expect, it } from "vitest";
import { createFixtures, getClient, hasSupabase, uid } from "./test-utils";

const fixtures = createFixtures();

async function trackPositionen(verkaufId: string) {
	const { data, error } = await getClient()
		.from("tb_position")
		.select("id")
		.eq("verkauf_id", verkaufId);
	if (error) throw error;
	for (const position of data) fixtures.track("tb_position", position.id);
}

async function verkaufDaten() {
	const saison = await fixtures.createSaison();
	const stand = await fixtures.createStand();
	const produkt = await fixtures.createProdukt();
	const profilId = await fixtures.getProfilId();
	return {
		saison,
		stand,
		produkt,
		profilId,
		kopf: {
			saison_id: saison.id,
			stand_id: stand.id,
			profil_id: profilId,
			reservierung_id: null,
			aktion_bz: null,
			preis_gesamt: 25,
			anmerkung: null,
		},
		positionen: [
			{
				produkt_id: produkt.id,
				menge: 1,
				einzelpreis: 25,
				kreuz_montiert: false,
				hoehe_cm: 150,
			},
		],
	};
}

describe.skipIf(!hasSupabase)(
	"Anfrage-Schutz für Sale-/Reservierungs-RPCs",
	() => {
		it("legt denselben Verkauf beim Replay desselben Schlüssels nicht doppelt an", async () => {
			const { kopf, positionen } = await verkaufDaten();
			const schluessel = `test-${uid()}`;

			const erster = await getClient().rpc("create_verkauf_mit_positionen", {
				p_verkauf: kopf,
				p_positionen: positionen,
				p_schluessel: schluessel,
			});
			expect(erster.error).toBeNull();
			fixtures.track("tb_verkauf", erster.data!.id);
			await trackPositionen(erster.data!.id);

			const zweiter = await getClient().rpc("create_verkauf_mit_positionen", {
				p_verkauf: kopf,
				p_positionen: positionen,
				p_schluessel: schluessel,
			});
			expect(zweiter.error).toBeNull();
			expect(zweiter.data!.id).toBe(erster.data!.id);
		});

		it("prüft beim Verkaufs-Update die Version und wiederholt den Schlüssel", async () => {
			const { stand, kopf, positionen } = await verkaufDaten();
			const erster = await getClient().rpc("create_verkauf_mit_positionen", {
				p_verkauf: kopf,
				p_positionen: positionen,
			});
			expect(erster.error).toBeNull();
			const verkauf = erster.data!;
			fixtures.track("tb_verkauf", verkauf.id);
			await trackPositionen(verkauf.id);

			const kopfUpdate = {
				stand_id: stand.id,
				aktion_bz: "Aktion",
				anmerkung: "erster",
				preis_gesamt: 25,
			};
			const schluessel = `test-${uid()}`;
			const update = await getClient().rpc("update_verkauf_mit_positionen", {
				p_verkauf_id: verkauf.id,
				p_kopf: kopfUpdate,
				p_positionen: positionen,
				p_schluessel: schluessel,
				p_version: verkauf.version,
			});
			expect(update.error).toBeNull();
			expect(update.data?.version).toBe(verkauf.version + 1);
			await trackPositionen(verkauf.id);

			const replay = await getClient().rpc("update_verkauf_mit_positionen", {
				p_verkauf_id: verkauf.id,
				p_kopf: kopfUpdate,
				p_positionen: positionen,
				p_schluessel: schluessel,
				p_version: verkauf.version,
			});
			expect(replay.error).toBeNull();
			expect(replay.data?.version).toBe(verkauf.version + 1);

			const neuer = await getClient().rpc("update_verkauf_mit_positionen", {
				p_verkauf_id: verkauf.id,
				p_kopf: { ...kopfUpdate, anmerkung: "neuer" },
				p_positionen: positionen,
				p_schluessel: `test-${uid()}`,
				p_version: verkauf.version + 1,
			});
			expect(neuer.error).toBeNull();
			expect(neuer.data?.version).toBe(verkauf.version + 2);
			await trackPositionen(verkauf.id);

			const veraltet = await getClient().rpc("update_verkauf_mit_positionen", {
				p_verkauf_id: verkauf.id,
				p_kopf: { ...kopfUpdate, anmerkung: "alt" },
				p_positionen: positionen,
				p_schluessel: `test-${uid()}`,
				p_version: verkauf.version,
			});
			expect(veraltet.error?.message).toContain("inzwischen geändert");
			const { data: aktuell } = await getClient()
				.from("tb_verkauf")
				.select("anmerkung")
				.eq("id", verkauf.id)
				.single();
			expect(aktuell?.anmerkung).toBe("neuer");
		});

		it("legt dieselbe Reservierung beim Replay desselben Schlüssels nicht doppelt an", async () => {
			const saison = await fixtures.createSaison();
			const stand = await fixtures.createStand();
			const kunde = await fixtures.createKunde();
			const profilId = await fixtures.getProfilId();
			const schluessel = `test-${uid()}`;
			const reservierung = {
				saison_id: saison.id,
				stand_id: stand.id,
				profil_id: profilId,
				kunde_id: kunde.id,
				versandart: "abholung",
				geplantes_datum: "2026-06-15",
			};

			const erster = await getClient().rpc("create_reservierung_mit_verkauf", {
				p_reservierung: reservierung,
				p_schluessel: schluessel,
			});
			expect(erster.error).toBeNull();
			fixtures.track("tb_reservierung", erster.data!.id);

			const zweiter = await getClient().rpc("create_reservierung_mit_verkauf", {
				p_reservierung: reservierung,
				p_schluessel: schluessel,
			});
			expect(zweiter.error).toBeNull();
			expect(zweiter.data!.id).toBe(erster.data!.id);
		});
	},
);
