import { vi } from "vitest";

// server-only throws in test environments (not a Next.js server context).
// The guard is only relevant at build time — safe to disable in tests.
vi.mock("server-only", () => ({}));

import "@testing-library/jest-dom/vitest";

// Die jsdom-Umgebung von vitest stellt localStorage nicht auf globalThis
// bereit (Node meldet nur die experimentäre, deaktivierte Node-Global): Mini-
// maler In-Memory-Ersatz für Tests, die das Anfrage-Journal nutzen
// (app/protected/_crud/anfrage-journal.ts).
if (typeof globalThis.localStorage === "undefined") {
	const speicher = new Map<string, string>();
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: (schluessel: string) => speicher.get(schluessel) ?? null,
			setItem: (schluessel: string, wert: string) =>
				void speicher.set(schluessel, String(wert)),
			removeItem: (schluessel: string) => void speicher.delete(schluessel),
			clear: () => void speicher.clear(),
			// Das Journal findet seine Einträge über length/key().
			key: (index: number) => Array.from(speicher.keys())[index] ?? null,
			get length() {
				return speicher.size;
			},
		},
	});
}
