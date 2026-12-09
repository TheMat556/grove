import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: "Grove – Baumverkauf",
		short_name: "Grove",
		description: "Verwaltung von saisonalen Baumverkäufen",
		start_url: "/protected",
		scope: "/",
		display: "standalone",
		lang: "de",
		background_color: "#ffffff",
		theme_color: "#262626",
		icons: [
			{
				src: "/icons/icon-192.png",
				sizes: "192x192",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icons/icon-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "any",
			},
			{
				src: "/icons/icon-maskable-512.png",
				sizes: "512x512",
				type: "image/png",
				purpose: "maskable",
			},
		],
	};
}
