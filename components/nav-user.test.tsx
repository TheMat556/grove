import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { push, signOut } = vi.hoisted(() => ({
	push: vi.fn(),
	signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/supabase/client", () => ({
	createClient: () => ({ auth: { signOut } }),
}));

beforeAll(() => {
	// jsdom hat kein matchMedia; use-mobile fragt es im Effect ab.
	window.matchMedia = ((query: string) => ({
		matches: false,
		media: query,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})) as unknown as typeof window.matchMedia;
});

import { SidebarProvider } from "@/components/ui/sidebar";
import { NavUser } from "./nav-user";

const user = {
	id: "00000000-0000-4000-8000-000000000001",
	name: "Dev User",
	email: "dev@grove.de",
};

function renderNavUser() {
	render(
		<SidebarProvider>
			<NavUser user={user} />
		</SidebarProvider>,
	);
}

describe("NavUser", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("öffnet das Benutzermenü", () => {
		renderNavUser();

		fireEvent.click(screen.getByRole("button", { name: /Dev User/ }));

		expect(
			screen.getByRole("menuitem", { name: "Mein Profil" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("menuitem", { name: "Abmelden" }),
		).toBeInTheDocument();
	});

	it("meldet ab und leitet zum Login", async () => {
		signOut.mockResolvedValue({ error: null });
		renderNavUser();

		fireEvent.click(screen.getByRole("button", { name: /Dev User/ }));
		fireEvent.click(screen.getByRole("menuitem", { name: "Abmelden" }));

		await waitFor(() => expect(signOut).toHaveBeenCalled());
		expect(push).toHaveBeenCalledWith("/auth/login");
	});
});
