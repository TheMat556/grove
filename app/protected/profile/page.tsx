import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SuchParams } from "@/lib/filter";
import { ListenBereich } from "../_crud/listen-bereich";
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

			<ListenBereich filter={<ProfileFilter searchParams={searchParams} />}>
				<ProfileList searchParams={searchParams} />
			</ListenBereich>
		</div>
	);
}
