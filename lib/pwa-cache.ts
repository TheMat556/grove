/**
 * Gecachte /protected-Seiten des Service Workers (siehe public/sw.js).
 *
 * Beim Abmelden gelöscht: Sonst könnte die Navigation nach dem Logout noch
 * das zwischengespeicherte HTML samt Kontodaten ausliefern, bevor die
 * Revalidierung greift. Inhaltsgehashte Assets bleiben unberührt.
 */
export async function seitenCacheLeeren(): Promise<void> {
	if (typeof caches === "undefined") return;
	try {
		const namen = await caches.keys();
		await Promise.all(
			namen
				.filter((name) => name.startsWith("grove-seiten-"))
				.map((name) => caches.delete(name)),
		);
	} catch {
		// Cache-API gesperrt: nichts zu löschen.
	}
}
