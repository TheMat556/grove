import type { ReactNode } from "react";
import { darfBearbeiten } from "@/lib/data/session";

/**
 * Blendet Bearbeiten-UI (Anlegen-Buttons, Aktions-Spalten) nur für Admins und
 * Mitarbeitende ein – Gäste sehen die App read-only. Serverseitig entscheiden,
 * unter Suspense verwenden (cacheComponents).
 */
export async function NurBearbeiter({ children }: { children: ReactNode }) {
	return (await darfBearbeiten()) ? children : null;
}
