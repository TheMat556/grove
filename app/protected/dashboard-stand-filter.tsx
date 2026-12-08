"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/ui/select";

const ALLE_STAENDE = "alle";

type DashboardStandFilterProps = {
	staende: Array<{ id: string; bezeichnung: string }>;
	/** Fehlt = alle Stände. */
	selectedId?: string;
};

/**
 * Allgemeiner Stand-Filter im Dashboard-Kopf. Schreibt den Stand als
 * `?stand=<id>` in die URL; der Server filtert damit alle Dashboard-Daten.
 */
export function DashboardStandFilter({
	staende,
	selectedId,
}: DashboardStandFilterProps) {
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();

	const value = selectedId ?? ALLE_STAENDE;
	const items = [
		{ value: ALLE_STAENDE, label: "Alle Stände" },
		...staende.map((stand) => ({
			value: stand.id,
			label: stand.bezeichnung,
		})),
	];

	function waehle(standId: string | null) {
		if (!standId || standId === value) return;

		const params = new URLSearchParams(searchParams.toString());
		if (standId === ALLE_STAENDE) {
			params.delete("stand");
		} else {
			params.set("stand", standId);
		}

		const query = params.toString();
		router.push(query ? `${pathname}?${query}` : pathname);
	}

	return (
		<Select items={items} value={value} onValueChange={waehle}>
			<SelectTrigger aria-label="Stand">
				<SelectValue />
			</SelectTrigger>
			<SelectContent>
				{items.map((item) => (
					<SelectItem key={item.value} value={item.value}>
						{item.label}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}
