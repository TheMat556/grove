import { Plus } from "lucide-react";
import { Suspense } from "react";
import { LadeSpinner } from "@/components/lade-spinner";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { FilterLeiste } from "../_crud/filter-leiste";
import { NurBearbeiter } from "../_crud/nur-bearbeiter";
import { SeitenKopf } from "../_crud/seiten-kopf";
import { ProfilDialog } from "./profil-dialog";
import { ProfileFilter, ProfileList } from "./profile-list";

export default function ProfilePage({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	return (
		<div className="flex flex-1 w-full flex-col gap-6">
			<SeitenKopf
				titel="Profile"
				beschreibung="Konten anlegen; Name, Telefon und Aktiv-Status hier pflegen."
				aktion={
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
				}
			/>

			<div className="flex flex-col gap-3">
				<FilterLeiste>
					<ProfileFilter searchParams={searchParams} />
				</FilterLeiste>
				<Suspense fallback={<LadeSpinner />}>
					<ProfileList searchParams={searchParams} />
				</Suspense>
			</div>
		</div>
	);
}
