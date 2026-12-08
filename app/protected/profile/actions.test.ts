import { beforeEach, describe, expect, it, vi } from "vitest";

const { revalidatePath, redirect } = vi.hoisted(() => ({
	revalidatePath: vi.fn(),
	redirect: vi.fn(),
}));

const {
	updateProfil,
	createProfilMitAuth,
	getCurrentProfil,
	assertDarfAendern,
} = vi.hoisted(() => ({
	updateProfil: vi.fn(async () => ({})),
	createProfilMitAuth: vi.fn(async () => ({})),
	getCurrentProfil: vi.fn(),
	assertDarfAendern: vi.fn(async () => undefined),
}));

vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/data/profil", () => ({ updateProfil, createProfilMitAuth }));
vi.mock("@/lib/data/session", () => ({ getCurrentProfil, assertDarfAendern }));

import { createProfilAction, updateProfilAction } from "./actions";

function formDataOf(entries: Record<string, string> = {}): FormData {
	const fd = new FormData();
	for (const [key, value] of Object.entries(entries)) {
		fd.set(key, value);
	}
	return fd;
}

const vollerDatensatz = formDataOf({
	id: "profil-2",
	name: "Neuer Name",
	telefon: "+43 664 000",
});

const neuesProfil = formDataOf({
	email: "maria@grove.de",
	passwort: "sicheresPasswort",
	name: "Maria Huber",
	rolle: "mitarbeiter",
	telefon: "+43 664 111",
	aktiv: "on",
});

describe("updateProfilAction – Rollen-Guard", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("verbietet Mitarbeiter das Ändern fremder Profile", async () => {
		getCurrentProfil.mockResolvedValue({
			id: "profil-1",
			rolle: "mitarbeiter",
		});
		const state = await updateProfilAction({}, vollerDatensatz);
		expect(state.message).toBe("Keine Berechtigung.");
		expect(updateProfil).not.toHaveBeenCalled();
	});

	it("erlaubt Mitarbeitern das Ändern des eigenen Profils", async () => {
		getCurrentProfil.mockResolvedValue({
			id: "profil-2",
			rolle: "mitarbeiter",
		});
		await updateProfilAction({}, vollerDatensatz);
		expect(updateProfil).toHaveBeenCalledWith(
			"profil-2",
			expect.objectContaining({ name: "Neuer Name" }),
		);
	});

	it("erlaubt Admins das Ändern fremder Profile", async () => {
		getCurrentProfil.mockResolvedValue({ id: "profil-1", rolle: "admin" });
		await updateProfilAction({}, vollerDatensatz);
		expect(updateProfil).toHaveBeenCalledWith(
			"profil-2",
			expect.objectContaining({ name: "Neuer Name" }),
		);
	});
});

describe("createProfilAction – Anlegen nur für Admins", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("verbietet Mitarbeitern das Anlegen von Profilen", async () => {
		getCurrentProfil.mockResolvedValue({
			id: "profil-1",
			rolle: "mitarbeiter",
		});
		const state = await createProfilAction({}, neuesProfil);
		expect(state.message).toBe("Keine Berechtigung.");
		expect(createProfilMitAuth).not.toHaveBeenCalled();
	});

	it("legt als Admin das Profil mit den Formulardaten an", async () => {
		getCurrentProfil.mockResolvedValue({ id: "profil-1", rolle: "admin" });
		const state = await createProfilAction({}, neuesProfil);
		expect(state.success).toBe(true);
		expect(createProfilMitAuth).toHaveBeenCalledWith({
			email: "maria@grove.de",
			passwort: "sicheresPasswort",
			name: "Maria Huber",
			rolle: "mitarbeiter",
			telefon: "+43 664 111",
			aktiv: true,
		});
	});
});

describe("updateProfilAction – Rollen-Änderung", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("Admins dürfen die Rolle ändern (z. B. Gast befördern)", async () => {
		getCurrentProfil.mockResolvedValue({ id: "profil-1", rolle: "admin" });
		await updateProfilAction(
			{},
			formDataOf({
				id: "profil-2",
				name: "Neuer Name",
				telefon: "+43 664 000",
				rolle: "mitarbeiter",
			}),
		);
		expect(updateProfil).toHaveBeenCalledWith(
			"profil-2",
			expect.objectContaining({ rolle: "mitarbeiter" }),
		);
	});

	it("Mitarbeitende können die eigene Rolle nicht ändern", async () => {
		getCurrentProfil.mockResolvedValue({
			id: "profil-2",
			rolle: "mitarbeiter",
		});
		await updateProfilAction(
			{},
			formDataOf({
				id: "profil-2",
				name: "Neuer Name",
				telefon: "+43 664 000",
				rolle: "admin",
			}),
		);
		expect(updateProfil).toHaveBeenCalledWith(
			"profil-2",
			expect.objectContaining({ rolle: undefined }),
		);
	});
});
