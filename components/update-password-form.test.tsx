import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyOtp, updateUser, push, refresh } = vi.hoisted(() => ({
	verifyOtp: vi.fn(),
	updateUser: vi.fn(),
	push: vi.fn(),
	refresh: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
	createClient: () => ({ auth: { verifyOtp, updateUser } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

import { UpdatePasswordForm } from "./update-password-form";

function passwortEingeben() {
	fireEvent.change(screen.getByLabelText("Neues Passwort"), {
		target: { value: "neuesPasswort123" },
	});
	fireEvent.click(screen.getByRole("button", { name: "Passwort speichern" }));
}

describe("UpdatePasswordForm", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("prüft den Code und setzt danach das neue Passwort", async () => {
		verifyOtp.mockResolvedValue({ error: null });
		updateUser.mockResolvedValue({ error: null });
		render(<UpdatePasswordForm email="neu@test.test" />);

		fireEvent.change(screen.getByLabelText("Code aus der E-Mail"), {
			target: { value: "123456" },
		});
		passwortEingeben();

		await waitFor(() =>
			expect(verifyOtp).toHaveBeenCalledWith({
				email: "neu@test.test",
				token: "123456",
				type: "recovery",
			}),
		);
		expect(updateUser).toHaveBeenCalledWith({ password: "neuesPasswort123" });
		expect(push).toHaveBeenCalledWith("/protected");
	});

	it("falscher Code: Meldung, kein Passwort-Update", async () => {
		verifyOtp.mockResolvedValue({
			error: new Error("Token has expired or is invalid"),
		});
		render(<UpdatePasswordForm email="neu@test.test" />);

		fireEvent.change(screen.getByLabelText("Code aus der E-Mail"), {
			target: { value: "000000" },
		});
		passwortEingeben();

		expect(await screen.findByText(/invalid/)).toBeInTheDocument();
		expect(updateUser).not.toHaveBeenCalled();
		expect(push).not.toHaveBeenCalled();
	});

	it("ohne E-Mail (Mail-Link-Flow) wird direkt gespeichert", async () => {
		updateUser.mockResolvedValue({ error: null });
		render(<UpdatePasswordForm />);

		passwortEingeben();

		await waitFor(() =>
			expect(updateUser).toHaveBeenCalledWith({
				password: "neuesPasswort123",
			}),
		);
		expect(verifyOtp).not.toHaveBeenCalled();
	});

	it("nach geprüftem Code: korrigierter Versuch braucht kein zweites verifyOtp", async () => {
		verifyOtp.mockResolvedValue({ error: null });
		updateUser
			.mockResolvedValueOnce({ error: new Error("Password is too weak") })
			.mockResolvedValueOnce({ error: null });
		render(<UpdatePasswordForm email="neu@test.test" />);

		fireEvent.change(screen.getByLabelText("Code aus der E-Mail"), {
			target: { value: "123456" },
		});
		passwortEingeben();

		expect(await screen.findByText(/too weak/)).toBeInTheDocument();

		fireEvent.change(screen.getByLabelText("Neues Passwort"), {
			target: { value: "besseresPasswort123" },
		});
		fireEvent.click(screen.getByRole("button", { name: "Passwort speichern" }));

		await waitFor(() =>
			expect(updateUser).toHaveBeenLastCalledWith({
				password: "besseresPasswort123",
			}),
		);
		expect(verifyOtp).toHaveBeenCalledTimes(1);
		expect(push).toHaveBeenCalledWith("/protected");
	});
});
