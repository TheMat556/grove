"use client";

import { useEffect } from "react";

/** Registriert den Service Worker; nötig für die PWA-Installierbarkeit. */
export function PwaRegister() {
	useEffect(() => {
		navigator.serviceWorker?.register("/sw.js").catch(() => {});
	}, []);

	return null;
}
