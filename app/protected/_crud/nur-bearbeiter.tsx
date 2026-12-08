import { type ReactNode, Suspense } from "react";
import { darfBearbeiten } from "@/lib/data/session";

/**
 * Blendet Bearbeiten-UI (Anlegen-Buttons, Aktions-Spalten) nur für Admins und
 * Mitarbeitende ein – Gäste sehen die App read-only. Die Suspense-Grenze steckt
 * hier drin, damit Aufrufer unter cacheComponents nichts vergessen können.
 */
export function NurBearbeiter({ children }: { children: ReactNode }) {
	return (
		<Suspense fallback={null}>
			<Inhalt>{children}</Inhalt>
		</Suspense>
	);
}

async function Inhalt({ children }: { children: ReactNode }) {
	return (await darfBearbeiten()) ? children : null;
}
