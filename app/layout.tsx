import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { PwaRegister } from "@/components/pwa-register";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
	? `https://${process.env.VERCEL_URL}`
	: "http://localhost:3000";

export const metadata: Metadata = {
	metadataBase: new URL(defaultUrl),
	title: "Grove",
	description: "Verwaltung von saisonalen Baumverkäufen",
	applicationName: "Grove",
	appleWebApp: {
		capable: true,
		title: "Grove",
		statusBarStyle: "default",
	},
	// Next setzt nur mobile-web-app-capable; iOS < 16.4 braucht die Apple-Variante.
	other: { "apple-mobile-web-app-capable": "yes" },
};

const geistSans = Geist({
	variable: "--font-geist-sans",
	display: "swap",
	subsets: ["latin"],
});

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="de" suppressHydrationWarning>
			<body className={`${geistSans.variable} font-sans antialiased`}>
				<PwaRegister />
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
