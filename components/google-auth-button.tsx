"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";

/**
 * Login/Registrierung über Google (OAuth + PKCE). Supabase leitet zu Google
 * und von dort auf /auth/callback zurück; neue Konten legt der DB-Trigger als
 * Gast an.
 */
export function GoogleAuthButton() {
	const [fehler, setFehler] = useState<string | null>(null);
	const [laeuft, setLaeuft] = useState(false);

	const anmelden = async () => {
		setLaeuft(true);
		setFehler(null);

		const supabase = createClient();
		const { error } = await supabase.auth.signInWithOAuth({
			provider: "google",
			options: {
				redirectTo: `${window.location.origin}/auth/callback`,
			},
		});

		// Bei Erfolg navigiert der Browser zu Google – nichts zurückzusetzen.
		if (error) {
			setFehler(error.message);
			setLaeuft(false);
		}
	};

	return (
		<div className="flex flex-col gap-2">
			<Button
				type="button"
				variant="outline"
				className="w-full"
				onClick={anmelden}
				disabled={laeuft}
			>
				<GoogleIcon />
				{laeuft ? "Weiterleitung…" : "Mit Google anmelden"}
			</Button>
			{fehler && <p className="text-sm text-red-500">{fehler}</p>}
		</div>
	);
}

/** Google-Logo (offizielle Farben); lucide hat kein Marken-Icon. */
function GoogleIcon() {
	return (
		<svg viewBox="0 0 24 24" className="size-4">
			<title>Google</title>
			<path
				fill="#4285F4"
				d="M21.6 12.23c0-.68-.06-1.36-.18-2.02H12v3.82h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.32Z"
			/>
			<path
				fill="#34A853"
				d="M12 22c2.7 0 4.97-.9 6.62-2.43l-3.24-2.5c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.58-4.12H3.07v2.58A10 10 0 0 0 12 22Z"
			/>
			<path
				fill="#FBBC05"
				d="M6.42 13.9a6 6 0 0 1 0-3.8V7.52H3.07a10 10 0 0 0 0 8.96l3.35-2.58Z"
			/>
			<path
				fill="#EA4335"
				d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A10 10 0 0 0 3.07 7.52l3.35 2.58C7.2 7.74 9.4 5.98 12 5.98Z"
			/>
		</svg>
	);
}
