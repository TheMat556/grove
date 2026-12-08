"use client";

import { type ComponentProps, type ReactElement, useCallback } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@/components/ui/dialog";
import { useAutoOpenNeu } from "../_crud/use-auto-open-neu";
import { ProfilForm } from "./profil-form";

type ProfilDialogProps = {
	mode: "create" | "edit";
	profil?: ComponentProps<typeof ProfilForm>["profil"];
	/** Edit: Rolle als Auswahl statt read-only (nur für Admins). */
	rolleAenderbar?: boolean;
	trigger: ReactElement;
};

/**
 * Dialog zum Anlegen oder Bearbeiten eines Profils.
 * Beim Bearbeiten schließt er sich nach Erfolg; beim Anlegen bleibt er offen,
 * damit das generierte Passwort zum Weitergeben sichtbar bleibt.
 */
export function ProfilDialog({
	mode,
	profil,
	rolleAenderbar,
	trigger,
}: ProfilDialogProps) {
	const [open, setOpen] = useAutoOpenNeu({ enabled: mode === "create" });
	// Stabil halten: sonst re-triggert das Success-State des Formulars den Effect.
	const close = useCallback(() => setOpen(false), [setOpen]);

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger render={trigger} />
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>
						{mode === "create"
							? "Profil anlegen"
							: `Profil bearbeiten: ${profil?.name}`}
					</DialogTitle>
					<DialogDescription>
						{mode === "create"
							? "Neues Konto mit E-Mail und Passwort anlegen."
							: "Name, Telefon oder Aktiv-Status ändern."}
					</DialogDescription>
				</DialogHeader>
				<ProfilForm
					mode={mode}
					profil={profil}
					rolleAenderbar={rolleAenderbar}
					onSuccess={mode === "edit" ? close : undefined}
				/>
			</DialogContent>
		</Dialog>
	);
}
