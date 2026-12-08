import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { ListenFilterSkeleton } from "@/components/listen-filter-skeleton";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { ProfilDialog } from "./profil-dialog";
import { ProfileFilter, ProfileList } from "./profile-list";

export default function ProfilePage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="font-bold text-2xl">Profile</h1>
					<p className="text-sm text-muted-foreground">
						Konten anlegen; Name, Telefon und Aktiv-Status hier pflegen.
					</p>
				</div>

				<div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 xl:w-auto xl:flex-nowrap">
					<Suspense fallback={<ListenFilterSkeleton />}>
						<ProfileFilter searchParams={searchParams} />
					</Suspense>
					<NurBearbeiter>
						<ProfilDialog
							mode="create"
							trigger={
								<Button
									size="lg"
									aria-label="Profil anlegen"
									className="shrink-0"
								>
									<Plus />
									<span className="hidden sm:inline">Profil anlegen</span>
								</Button>
							}
						/>
					</NurBearbeiter>
				</div>
			</div>

			<Suspense fallback={<LadeSpinner />}>
				<ProfileList searchParams={searchParams} />
			</Suspense>
		</div>
	);
}
