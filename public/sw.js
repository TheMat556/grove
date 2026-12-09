// ponytail: minimaler Service Worker – erfüllt nur Chromes
// Installierbarkeits-Anforderung (Fetch-Handler vorhanden). Cached nichts,
// also kein Offline-Betrieb. Offline-Cache erst bauen, wenn er gebraucht wird.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
	event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", () => {});
