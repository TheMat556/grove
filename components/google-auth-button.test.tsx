import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { signInWithOAuth } = vi.hoisted(() => ({ signInWithOAuth: vi.fn() }));

vi.mock("@/lib/supabase/client", () => ({
	createClient: () => ({ auth: { signInWithOAuth } }),
}));

import { GoogleAuthButton } from "./google-auth-button";

describe("GoogleAuthButton", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("startet den OAuth-Flow mit dem Callback als redirectTo", async () => {
		signInWithOAuth.mockResolvedValue({ error: null });
		render(<GoogleAuthButton />);

		fireEvent.click(screen.getByRole("button", { name: /Google/ }));

		await waitFor(() =>
			expect(signInWithOAuth).toHaveBeenCalledWith({
				provider: "google",
				options: { redirectTo: `${window.location.origin}/auth/callback` },
			}),
		);
	});

	it("zeigt die Fehlermeldung, wenn der Provider nicht aktiv ist", async () => {
		signInWithOAuth.mockResolvedValue({
			error: new Error("Unsupported provider: provider is not enabled"),
		});
		render(<GoogleAuthButton />);

		fireEvent.click(screen.getByRole("button", { name: /Google/ }));

		expect(
			await screen.findByText(/provider is not enabled/),
		).toBeInTheDocument();
	});
});
