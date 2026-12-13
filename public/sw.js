// Grove Service Worker.
//
// Aufgabe: die App fühlt sich wie eine native App an –
// 1. Statische Assets (Content-gehasht, unveränderlich) aus dem Cache.
// 2. Besuchte /protected-Seiten sofort aus dem Cache anzeigen
//    (stale-while-revalidate) und im Hintergrund aktualisieren. Damit sind
//    Seiten instant und offline öffnbar.
//
// Bewusst NICHT gachen: /auth und alles unterhalb (Anmeldeseiten immer frisch),
// POST-Requests (Server Actions/Forms – nie aus dem Cache beantwortet) und
// Next-RSC-Fetches (Router-Prefetches sind fetch(), kein navigate-Mode).
//
// Hinweis: Der Cache enthält angemeldetes HTML auf diesem Gerät. Die App ist
// ein persönliches Werkzeug (installierte PWA), kein öffentlicher Rechner.

const VERSION = "grove-v2";
const SEITEN = `grove-seiten-${VERSION}`;
const STATISCH = `grove-statisch-${VERSION}`;
const MAX_SEITEN = 30;

self.addEventListener("install", () => {
	// Sofort übernehmen, nicht auf das Schließen alter Tabs warten.
	self.skipWaiting();
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		(async () => {
			const namen = await caches.keys();
			await Promise.all(
				namen
					.filter(
						(name) => name.startsWith("grove-") && !name.endsWith(VERSION),
					)
					.map((name) => caches.delete(name)),
			);
			await self.clients.claim();
		})(),
	);
});

self.addEventListener("fetch", (event) => {
	const { request } = event;
	if (request.method !== "GET") return;

	const url = new URL(request.url);
	if (url.origin !== self.location.origin) return;

	if (
		url.pathname.startsWith("/_next/static/") ||
		url.pathname.startsWith("/icons/") ||
		url.pathname === "/manifest.webmanifest"
	) {
		// Unveränderliche Assets (Hash im Pfad): einmal holen, immer aus dem Cache.
		event.respondWith(cacheFirst(request, STATISCH));
		return;
	}

	if (request.mode === "navigate" && url.pathname.startsWith("/protected")) {
		event.respondWith(staleWhileRevalidate(event, request, SEITEN));
	}
});

async function cacheFirst(request, cacheName) {
	const cache = await caches.open(cacheName);
	const treffer = await cache.match(request);
	if (treffer) return treffer;

	const antwort = await fetch(request);
	if (antwort.ok) {
		// Ein Cache-Fehler (z. B. voller Speicher) darf die erfolgreiche
		// Netzwerk-Antwort nicht verwerfen.
		await cache.put(request, antwort.clone()).catch(() => {});
	}
	return antwort;
}

async function staleWhileRevalidate(event, request, cacheName) {
	const cache = await caches.open(cacheName);
	const treffer = await cache.match(request);

	// Unabhängig vom Cache-Treffer im Hintergrund aktualisieren; bei einem
	// Netzwerkfehler bleibt der alte Stand einfach stehen. Cache-Schreibfehler
	// werden getrennt behandelt: Die frische Antwort zählt trotzdem.
	const aktualisieren = (async () => {
		const antwort = await fetch(request);
		if (antwort.ok) {
			try {
				await cache.put(request, antwort.clone());
				await begrenzen(cache);
			} catch {
				// Cache voll/gesperrt: Antwort trotzdem ausliefern.
			}
		}
		return antwort;
	})().catch(() => null);

	if (treffer) {
		// Sofort aus dem Cache antworten; die Revalidierung darf die Antwort
		// nicht blockieren (sonst wäre es kein stale-while-revalidate). Der
		// Lebenszyklus des Fetch-Events hält den Lauf am Leben.
		event.waitUntil(aktualisieren);
		return treffer;
	}

	const frisch = await aktualisieren;
	return (
		frisch ??
		new Response(
			"Seite offline nicht im Cache – bitte einmal mit Verbindung öffnen.",
			{ status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } },
		)
	);
}

/** Älteste Einträge entfernen, damit der Seiten-Cache nicht unendlich wächst. */
async function begrenzen(cache) {
	const schluessel = await cache.keys();
	if (schluessel.length <= MAX_SEITEN) return;
	for (const anfrage of schluessel.slice(0, schluessel.length - MAX_SEITEN)) {
		await cache.delete(anfrage);
	}
}
