import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/protected" }));

// Next-Link ohne Router-Kontext rendern; der Klick-Handler bleibt erhalten.
vi.mock("next/link", async () => {
	const { createElement } = await import("react");
	return {
		default: ({
			href,
			onClick,
			...props
		}: {
			href: string;
			onClick?: (event: { preventDefault: () => void }) => void;
		} & Record<string, unknown>) =>
			createElement("a", {
				href,
				// Sonst versucht jsdom, das Dokument zu verlassen (Log-Rauschen).
				onClick: (event: { preventDefault: () => void }) => {
					event.preventDefault();
					onClick?.(event);
				},
				...props,
			}),
	};
});

beforeAll(() => {
	// Schmaler Viewport: useIsMobile meldet ein Mobilgerät.
	Object.defineProperty(window, "innerWidth", {
		writable: true,
		configurable: true,
		value: 500,
	});
	window.matchMedia = ((query: string) => ({
		matches: true,
		media: query,
		onchange: null,
		addListener: vi.fn(),
		removeListener: vi.fn(),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})) as unknown as typeof window.matchMedia;
});

import {
	Sidebar,
	SidebarProvider,
	SidebarTrigger,
} from "@/components/ui/sidebar";
import { NavMain } from "./nav-main";

function renderSidebar() {
	return render(
		<SidebarProvider>
			<Sidebar>
				<NavMain />
			</Sidebar>
			<SidebarTrigger />
		</SidebarProvider>,
	);
}

describe("NavMain", () => {
	it("schließt das mobile Sheet nach der Auswahl eines Ziels", async () => {
		renderSidebar();

		fireEvent.click(screen.getByRole("button", { name: "Toggle Sidebar" }));
		expect(screen.getByRole("dialog", { name: "Sidebar" })).toBeInTheDocument();

		fireEvent.click(screen.getByRole("link", { name: "Kunden" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("dialog", { name: "Sidebar" }),
			).not.toBeInTheDocument(),
		);
	});
});
