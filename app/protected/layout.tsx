import { Suspense } from "react";
import { AppSidebar } from "@/components/app-sidebar";
import { CreateMenu } from "@/components/create-menu";
import { MobileNav } from "@/components/mobile-nav";
import { SaisonSwitcher } from "@/components/saison-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { Separator } from "@/components/ui/separator";
import {
	SidebarInset,
	SidebarProvider,
	SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { darfBearbeiten, getCurrentProfilId } from "@/lib/data/session";
import { cn } from "@/lib/utils";
import { NurBearbeiter } from "./_crud/nur-bearbeiter";
import { SpeicherFeedback } from "./_crud/speicher-manager";

export default function ProtectedLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<SidebarProvider className="h-svh overflow-hidden">
			<Suspense>
				<AppSidebar />
			</Suspense>
			<SidebarInset className="min-w-0">
				<Suspense fallback={null}>
					<MobileNavMitRechten />
				</Suspense>
				<header className="flex h-12 shrink-0 items-center gap-2 bg-transparent">
					<div className="flex w-full items-center gap-1 px-3 lg:gap-2 lg:px-4">
						<SidebarTrigger className="-ml-1" />
						<Separator
							orientation="vertical"
							className="mr-2 data-[orientation=vertical]:h-6"
						/>
						<NurBearbeiter>
							<CreateMenu />
						</NurBearbeiter>
						<div className="ml-auto flex items-center gap-2">
							<Suspense fallback={<Skeleton className="h-7 w-36 sm:w-44" />}>
								<SaisonSwitcher />
							</Suspense>
							<ThemeSwitcher />
						</div>
					</div>
				</header>
				<div
					className={cn(
						// Immer scrollen: oberhalb von md gab es vorher keinen Scroll-Container,
						// dadurch wurde der Inhalt am Fensterrand abgeschnitten.
						"flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto rounded-xl bg-background p-4 shadow-sm md:mx-2 md:mb-2 max-md:mx-0 max-md:mb-0 max-md:rounded-b-none max-md:shadow-none max-md:pb-24",
					)}
				>
					{children}
				</div>
				{/* Globales Feedback der Hintergrund-Speicherungen (Erfolgs-/Fehler-
				    Dialog, „Speichert…"-Hinweis) und Replay abgebrochener Requests. */}
				<Suspense fallback={null}>
					<SpeicherFeedbackMitKonto />
				</Suspense>
			</SidebarInset>
		</SidebarProvider>
	);
}

/** Untere Navigation; der zentrale Anlegen-Button entfällt für Gäste. */
async function MobileNavMitRechten() {
	return <MobileNav kannBearbeiten={await darfBearbeiten()} />;
}

/** Feedback der Hintergrund-Speicherungen, dem angemeldeten Konto zugeordnet. */
async function SpeicherFeedbackMitKonto() {
	return <SpeicherFeedback benutzerId={await getCurrentProfilId()} />;
}
