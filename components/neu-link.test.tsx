import { createEvent, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { NEU_DIALOG_EVENT } from "@/lib/neu-dialog";

const { pathname } = vi.hoisted(() => ({ pathname: { value: "/protected" } }));

vi.mock("next/navigation", () => ({
	usePathname: () => pathname.value,
}));

// Als schlichtes <a>, damit der Test das Browser-Verhalten prüft und nicht Next.
vi.mock("next/link", () => ({
	default: ({ children, ...props }: ComponentProps<"a">) => (
		<a {...props}>{children}</a>
	),
}));

import { NeuLink } from "./neu-link";

function mitEventSpy() {
	const handler = vi.fn();
	window.addEventListener(NEU_DIALOG_EVENT, handler);
	return handler;
}

/** Klick als cancelbares MouseEvent, damit defaultPrevented prüfbar ist. */
function klick(element: HTMLElement, init: MouseEventInit = {}): Event {
	const event = createEvent.click(element, init);
	fireEvent(element, event);
	return event;
}

describe("NeuLink", () => {
	it("öffnet auf der eigenen Seite den Dialog per Event statt zu navigieren", () => {
		pathname.value = "/protected/verkaeufe";
		const handler = mitEventSpy();
		render(
			<NeuLink href="/protected/verkaeufe?neu=1">Verkauf erfassen</NeuLink>,
		);

		const event = klick(screen.getByRole("link", { name: "Verkauf erfassen" }));

		expect(event.defaultPrevented).toBe(true);
		expect(handler).toHaveBeenCalledTimes(1);
		window.removeEventListener(NEU_DIALOG_EVENT, handler);
	});

	it("lässt normale Navigation auf andere Seiten zu", () => {
		pathname.value = "/protected";
		const handler = mitEventSpy();
		render(
			<NeuLink href="/protected/verkaeufe?neu=1">Verkauf erfassen</NeuLink>,
		);

		const event = klick(screen.getByRole("link", { name: "Verkauf erfassen" }));

		expect(event.defaultPrevented).toBe(false);
		expect(handler).not.toHaveBeenCalled();
		window.removeEventListener(NEU_DIALOG_EVENT, handler);
	});

	it("fängt modifizierte Klicks auf der eigenen Seite nicht ab", () => {
		pathname.value = "/protected";
		const handler = mitEventSpy();
		render(<NeuLink href="/protected?neu=1">Anlegen</NeuLink>);

		for (const init of [
			{ metaKey: true },
			{ ctrlKey: true },
			{ shiftKey: true },
			{ altKey: true },
			{ button: 1 },
		]) {
			const event = klick(screen.getByRole("link", { name: "Anlegen" }), init);
			expect(event.defaultPrevented).toBe(false);
		}
		expect(handler).not.toHaveBeenCalled();
		window.removeEventListener(NEU_DIALOG_EVENT, handler);
	});

	it("fängt Links mit anderem Target nicht ab", () => {
		pathname.value = "/protected";
		const handler = mitEventSpy();
		render(
			<NeuLink href="/protected?neu=1" target="_blank">
				Anlegen
			</NeuLink>,
		);

		const event = klick(screen.getByRole("link", { name: "Anlegen" }));

		expect(event.defaultPrevented).toBe(false);
		expect(handler).not.toHaveBeenCalled();
		window.removeEventListener(NEU_DIALOG_EVENT, handler);
	});
});
