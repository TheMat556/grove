// @vitest-environment node
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import {
	createTestProfil,
	deleteTestAuthUser,
	getClient,
	uid,
} from "./test-utils";

const url = process.env.SUPABASE_TEST_URL;
const publishableKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
const hasRlsEnv = !!url && !!publishableKey;

/**
 * RLS aus den Tabellen-Migrationen mit echten angemeldeten Clients:
 * Neue Nutzer starten als Gast, Gäste lesen alles und schreiben nichts,
 * Mitarbeitende schreiben, und niemand befördert sich selbst.
 */
describe.skipIf(!hasRlsEnv)("RLS: Rollen-Schutz", () => {
	const created: string[] = [];

	afterAll(async () => {
		for (const id of created) {
			await deleteTestAuthUser(id);
		}
	});

	/** Auth-User mit Rolle anlegen und mit Publishable-Key als dieser anmelden. */
	async function clientAls(rolle: "gast" | "mitarbeiter"): Promise<{
		client: SupabaseClient;
		profilId: string;
	}> {
		const profil = await createTestProfil({ rolle });
		created.push(profil.id);

		const client = createClient(url!, publishableKey!);
		const { error } = await client.auth.signInWithPassword({
			email: profil.email,
			password: "test123",
		});
		if (error) throw error;

		return { client, profilId: profil.id };
	}

	it("neue Auth-User starten als Gast (Sign-up-Trigger + DB-Default)", async () => {
		// admin.createUser feuert denselben Trigger trg_create_profil_for_new_user
		// wie der Self-Sign-up; createTestProfil würde die Rolle überschreiben.
		const email = `rls-${uid()}@test.test`;
		const { data, error } = await getClient().auth.admin.createUser({
			email,
			password: "test123",
			email_confirm: true,
		});
		if (error) throw error;
		created.push(data.user.id);

		const { data: profil } = await getClient()
			.from("tb_profil")
			.select("rolle")
			.eq("id", data.user.id)
			.single();

		expect(profil?.rolle).toBe("gast");
	});

	it("Gäste lesen alle Tabellen, schreiben aber nichts", async () => {
		const { client } = await clientAls("gast");

		const { error: leseFehler } = await client
			.from("tb_kunde")
			.select("id")
			.limit(1);
		expect(leseFehler).toBeNull();

		const { error: leseEinstellungen } = await client
			.from("tb_einstellungen")
			.select("id")
			.limit(1);
		expect(leseEinstellungen).toBeNull();

		const { error: kundeFehler } = await client.from("tb_kunde").insert({
			name: `gast-${uid()}`,
			telefon: "",
			adresse: "",
			ist_firma: false,
		});
		expect(kundeFehler).toBeTruthy();

		// UPDATE ohne Treffer meldet PostgREST nicht als Fehler – stattdessen
		// prüfen, dass der Wert unverändert bleibt.
		const { data: vorher } = await client
			.from("tb_einstellungen")
			.select("sms_aktiv")
			.eq("id", 1)
			.single();
		const { error: einstellungenFehler } = await client
			.from("tb_einstellungen")
			.update({ sms_aktiv: !vorher!.sms_aktiv })
			.eq("id", 1);
		expect(einstellungenFehler).toBeNull();
		const { data: nachher } = await client
			.from("tb_einstellungen")
			.select("sms_aktiv")
			.eq("id", 1)
			.single();
		expect(nachher?.sms_aktiv).toBe(vorher?.sms_aktiv);
	});

	it("Mitarbeitende dürfen schreiben", async () => {
		const { client } = await clientAls("mitarbeiter");

		const { data: kunde, error } = await client
			.from("tb_kunde")
			.insert({
				name: `ma-${uid()}`,
				telefon: "",
				adresse: "",
				ist_firma: false,
			})
			.select()
			.single();
		expect(error).toBeNull();

		const { error: loeschFehler } = await getClient()
			.from("tb_kunde")
			.delete()
			.eq("id", kunde!.id);
		expect(loeschFehler).toBeNull();
	});

	it("Gäste können ihre Rolle nicht selbst ändern, eigene Felder schon", async () => {
		const { client, profilId } = await clientAls("gast");

		const { error: rolleFehler } = await client
			.from("tb_profil")
			.update({ rolle: "admin" })
			.eq("id", profilId);
		expect(rolleFehler?.message).toContain("Rolle darf nur von einem Admin");

		const { error: telefonFehler } = await client
			.from("tb_profil")
			.update({ telefon: "+43 664 000" })
			.eq("id", profilId);
		expect(telefonFehler).toBeNull();
	});
});
