// @vitest-environment node
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirect, exchangeCodeForSession } = vi.hoisted(() => ({
	redirect: vi.fn((url: string): never => {
		throw new Error(`REDIRECT:${url}`);
	}),
	exchangeCodeForSession: vi.fn(),
}));

vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/supabase/server", () => ({
	createClient: vi.fn(async () => ({ auth: { exchangeCodeForSession } })),
}));

import { GET } from "./route";

const anfrage = (url: string) => new Request(url) as unknown as NextRequest;

describe("OAuth-Callback", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("ohne Code: Fehlerseite", async () => {
		await expect(
			GET(anfrage("http://localhost:3000/auth/callback")),
		).rejects.toThrow("REDIRECT:/auth/error");
		expect(exchangeCodeForSession).not.toHaveBeenCalled();
	});

	it("tauscht den Code und leitet ins Protected-Layout", async () => {
		exchangeCodeForSession.mockResolvedValue({ error: null });

		await expect(
			GET(anfrage("http://localhost:3000/auth/callback?code=abc")),
		).rejects.toThrow("REDIRECT:/protected");
		expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
	});

	it("fehlgeschlagener Tausch: Fehlerseite mit Meldung", async () => {
		exchangeCodeForSession.mockResolvedValue({
			error: new Error("invalid code"),
		});

		await expect(
			GET(anfrage("http://localhost:3000/auth/callback?code=abc")),
		).rejects.toThrow("REDIRECT:/auth/error?error=invalid%20code");
	});
});
