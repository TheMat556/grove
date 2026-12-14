import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Script from "next/script";
import { ThemeProvider } from "next-themes";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
	? `https://${process.env.VERCEL_URL}`
	: "http://localhost:3000";

export const metadata: Metadata = {
	metadataBase: new URL(defaultUrl),
	title: "Grove",
	description: "Verwaltung von saisonalen Baumverkäufen",
	appleWebApp: {
		capable: true,
		title: "Grove",
	},
};

const geistSans = Geist({
	variable: "--font-geist-sans",
	display: "swap",
	subsets: ["latin"],
});

/**
 * Service Worker nur in Produktion. In `next dev` ändern sich Chunks bei jedem
 * Speichern; ein Cache mit altem HTML/JS führt dann zu einer Seite, die endlos
 * neu lädt.
 *
 * Im Dev-Modus entfernt ein *inline* Skript alte Registrierungen und Caches,
 * bevor React hydratisiert: Ein kaputter Chunk-Cache verhindert genau die
 * Hydration – ein afterInteractive-Skript käme nie dran.
 */
const istProduktion = process.env.NODE_ENV === "production";

const swRegistrierung = `navigator.serviceWorker?.register("/sw.js", { updateViaCache: "none" }).catch(() => {});`;

const swAufraeumen = `
	if ("serviceWorker" in navigator) {
		navigator.serviceWorker.getRegistrations()
			.then(function (registrierungen) {
				return Promise.all(registrierungen.map(function (r) { return r.unregister(); }));
			})
			.catch(function () {});
	}
	if (typeof caches !== "undefined") {
		caches.keys()
			.then(function (namen) {
				return Promise.all(namen.map(function (name) { return caches.delete(name); }));
			})
			.catch(function () {});
	}
`;

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="de" suppressHydrationWarning>
			<body className={`${geistSans.variable} font-sans antialiased`}>
				{istProduktion ? (
					<Script id="sw-register" strategy="afterInteractive">
						{swRegistrierung}
					</Script>
				) : (
					// biome-ignore lint/security/noDangerouslySetInnerHtml: statisches, eingebautes Dev-Aufräumen
					<script dangerouslySetInnerHTML={{ __html: swAufraeumen }} />
				)}
				<ThemeProvider
					attribute="class"
					defaultTheme="system"
					enableSystem
					disableTransitionOnChange
				>
					{children}
				</ThemeProvider>
			</body>
		</html>
	);
}
