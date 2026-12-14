// Grove Service Worker.
//
// Aufgabe: die App fühlt sich wie eine native App an –
// 1. Statische Assets (Content-gehasht, unveränderlich) aus dem Cache.
// 2. Besuchte /protected-Seiten offline öffnbar: Das Netz hat Vorrang, der
//    Cache springt nur ein, wenn keine Verbindung besteht.
//
// Bewusst NICHT im Cache: /auth und alles unterhalb (Anmeldeseiten immer
// frisch), POST-Requests (Server Actions/Forms – nie aus dem Cache
// beantwortet) und Next-RSC-Fetches (Router-Prefetches sind fetch(), kein
// navigate-Mode).
//
// Warum keine cache-first-Seiten: Veraltetes HTML verweist auf Chunks, die es
// nach einem Deploy nicht mehr gibt. Die Seite lädt dann endlos neu, statt zu
// rendern. Aus demselben Grund registriert app/layout.tsx diesen Worker nur in
// Produktion – in `next dev` ändern sich die Chunks bei jedem Speichern.
//
// Hinweis: Der Cache enthält angemeldetes HTML auf diesem Gerät. Die App ist
// ein persönliches Werkzeug (installierte PWA), kein öffentlicher Rechner.

const VERSION = "grove-v3";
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
		event.respondWith(netzwerkZuerst(event, request, SEITEN));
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

/**
 * Seiten: erst das Netz, bei Verbindungsfehler der Cache. Das hält HTML und
 * Chunks zusammen (kein Neu-laden-Loop nach Deploys) und ist offline trotzdem
 * bedienbar.
 */
async function netzwerkZuerst(event, request, cacheName) {
	const cache = await caches.open(cacheName);

	try {
		const antwort = await fetch(request);
		// Nur echte /protected-Antworten cachen: Nach abgelaufener Sitzung
		// endet der Fetch auf /auth/login; das darf nicht unter der
		// geschützten URL liegen.
		if (antwort.ok && new URL(antwort.url).pathname.startsWith("/protected")) {
			event.waitUntil(
				cache
					.put(request, antwort.clone())
					.then(() => begrenzen(cache))
					.catch(() => {}),
			);
		}
		return antwort;
	} catch {
		const treffer = await cache.match(request);
		if (treffer) return treffer;
		return new Response(
			"Seite offline nicht im Cache – bitte einmal mit Verbindung öffnen.",
			{ status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } },
		);
	}
}

/** Älteste Einträge entfernen, damit der Seiten-Cache nicht unendlich wächst. */
async function begrenzen(cache) {
	const schluessel = await cache.keys();
	if (schluessel.length <= MAX_SEITEN) return;
	for (const anfrage of schluessel.slice(0, schluessel.length - MAX_SEITEN)) {
		await cache.delete(anfrage);
	}
}
