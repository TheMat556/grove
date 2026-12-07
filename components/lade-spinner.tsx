import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Zentrierter Lade-Spinner für Suspense-Fallbacks. Füllt die verfügbare Höhe,
 * damit der Inhalt beim Laden nicht springt.
 */
export function LadeSpinner({ className }: { className?: string }) {
	return (
		<div
			role="status"
			aria-live="polite"
			className={cn(
				"flex w-full flex-1 items-center justify-center py-10",
				className,
			)}
		>
			<LoaderCircle
				aria-hidden
				className="size-5 animate-spin text-muted-foreground"
			/>
			<span className="sr-only">Lädt…</span>
		</div>
	);
}
