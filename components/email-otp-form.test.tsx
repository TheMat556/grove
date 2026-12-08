import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyOtp, resend, push, refresh } = vi.hoisted(() => ({
	verifyOtp: vi.fn(),
	resend: vi.fn(),
	push: vi.fn(),
	refresh: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
	createClient: () => ({ auth: { verifyOtp, resend } }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, refresh }) }));

import { EmailOtpForm } from "./email-otp-form";

function codeEingeben(code = "123456") {
	fireEvent.change(screen.getByLabelText("Code aus der E-Mail"), {
		target: { value: code },
	});
	fireEvent.click(screen.getByRole("button", { name: "Bestätigen" }));
}

describe("EmailOtpForm", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("bestätigt den Code und leitet ins Protected-Layout", async () => {
		verifyOtp.mockResolvedValue({ error: null });
		render(<EmailOtpForm email="neu@test.test" />);

		codeEingeben();

		await waitFor(() =>
			expect(verifyOtp).toHaveBeenCalledWith({
				email: "neu@test.test",
				token: "123456",
				type: "signup",
			}),
		);
		expect(push).toHaveBeenCalledWith("/protected");
	});

	it("zeigt einen falschen Code als Meldung und leitet nicht weiter", async () => {
		verifyOtp.mockResolvedValue({
			error: new Error("Token has expired or is invalid"),
		});
		render(<EmailOtpForm email="neu@test.test" />);

		codeEingeben();

		expect(await screen.findByText(/invalid/)).toBeInTheDocument();
		expect(push).not.toHaveBeenCalled();
	});

	it("sendet den Code erneut", async () => {
		resend.mockResolvedValue({ error: null });
		render(<EmailOtpForm email="neu@test.test" />);

		fireEvent.click(screen.getByRole("button", { name: /erneut senden/i }));

		await waitFor(() =>
			expect(resend).toHaveBeenCalledWith({
				type: "signup",
				email: "neu@test.test",
			}),
		);
		expect(await screen.findByText(/Neuer Code/)).toBeInTheDocument();
	});

	it("blockiert Doppelklick, solange der Versand läuft", async () => {
		let antwort: (wert: { error: null }) => void = () => {};
		resend.mockReturnValue(
			new Promise((resolve) => {
				antwort = resolve;
			}),
		);
		render(<EmailOtpForm email="neu@test.test" />);

		fireEvent.click(screen.getByRole("button", { name: /erneut senden/i }));

		const sendend = screen.getByRole("button", { name: "Wird gesendet…" });
		expect(sendend).toBeDisabled();
		fireEvent.click(sendend);
		expect(resend).toHaveBeenCalledTimes(1);

		antwort({ error: null });
		await waitFor(() =>
			expect(
				screen.getByRole("button", { name: /erneut senden/i }),
			).toBeEnabled(),
		);
	});
});
