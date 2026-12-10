import { Pencil } from "lucide-react";
import { ListeLeer } from "@/components/liste-leer";
import { ListenFilter } from "@/components/listen-filter";
import { TabellenFuss } from "@/components/tabellen-fuss";
import { Button } from "@/components/ui/button";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { getProfile } from "@/lib/data/profil";
import { darfBearbeiten, getCurrentProfil } from "@/lib/data/session";
import {
	type FilterDefinition,
	type FilterEingabe,
	filtereZeilen,
	filterOptionen,
	leseSuchZustand,
	type SuchParams,
	schneideSeite,
} from "@/lib/filter";
import { ROLLE_LABELS, rolleLabel } from "@/lib/schemas/profil";
import { nurAbSm, ZeilenDetails } from "../_crud/zeilen-details";
import { ProfilDialog } from "./profil-dialog";

const PROFILE_FILTER_KEYS = ["rolle", "status"] as const;

const STATUS_LABELS: Record<string, string> = {
	aktiv: "Aktiv",
	inaktiv: "Inaktiv",
};

type Profil = Awaited<ReturnType<typeof getProfile>>[number];

const profilRolle = (profil: Profil) => profil.rolle;
const profilStatus = (profil: Profil) => (profil.aktiv ? "aktiv" : "inaktiv");

function filtereProfile(profile: Profil[], { q, filter }: FilterEingabe) {
	return {
		treffer: filtereZeilen(
			profile,
			{ q, filter },
			{
				suche: (profil) => [
					profil.name,
					profil.telefon,
					rolleLabel(profilRolle(profil)),
					STATUS_LABELS[profilStatus(profil)],
				],
				filter: { rolle: profilRolle, status: profilStatus },
			},
		),
		definitionen: [
			{
				key: "rolle",
				label: "Rolle",
				optionen: filterOptionen(profile, profilRolle, ROLLE_LABELS),
			},
			{
				key: "status",
				label: "Status",
				optionen: filterOptionen(profile, profilStatus, STATUS_LABELS),
			},
		] satisfies FilterDefinition[],
	};
}

async function ladeProfile(searchParams: Promise<SuchParams>) {
	const [profile, params] = await Promise.all([getProfile(), searchParams]);
	return {
		profile,
		...leseSuchZustand(params, PROFILE_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function ProfileFilter({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { profile, q, aktiv, weitere } = await ladeProfile(searchParams);
	if (profile.length === 0) return null;

	const { treffer, definitionen } = filtereProfile(profile, {
		q,
		filter: aktiv,
	});

	return (
		<ListenFilter
			q={q}
			platzhalter="Profile durchsuchen…"
			definitionen={definitionen}
			aktiv={aktiv}
			treffer={treffer.length}
			gesamt={profile.length}
			weitereParams={weitere}
		/>
	);
}

/** Profilliste als Tabelle mit Bearbeiten-Dialog je Zeile. */
export async function ProfileList({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { profile, q, aktiv, seite, proSeite } =
		await ladeProfile(searchParams);

	if (profile.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Profile vorhanden.
			</p>
		);
	}

	const { treffer } = filtereProfile(profile, { q, filter: aktiv });

	// Gäste sehen die Liste read-only; nur Admins dürfen Rollen ändern.
	const kannBearbeiten = await darfBearbeiten();
	const rolleAenderbar = (await getCurrentProfil()).rolle === "admin";

	// Bewusst ohne Anlegen und Löschen: tb_profil.id == auth.users.id.
	// Profile entstehen beim Sign-up (DB-Trigger), Löschen würde den Auth-User
	// mitentfernen (FK ON DELETE CASCADE).
	if (treffer.length === 0) {
		return <ListeLeer>Keine Profile für Suche oder Filter gefunden.</ListeLeer>;
	}

	const ausschnitt = schneideSeite(treffer, { seite, proSeite });

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Name</TableHead>
						<TableHead className={nurAbSm}>Rolle</TableHead>
						<TableHead className={nurAbSm}>Telefon</TableHead>
						<TableHead className={nurAbSm}>Status</TableHead>
						{kannBearbeiten && (
							<TableHead className="text-right">Aktion</TableHead>
						)}
					</TableRow>
				</TableHeader>
				<TableBody>
					{ausschnitt.zeilen.map((profil) => (
						<TableRow key={profil.id}>
							<TableCell className="font-medium">
								{profil.name}
								<ZeilenDetails
									items={[
										<span key="rolle">{rolleLabel(profilRolle(profil))}</span>,
										profil.telefon ? (
											<span key="telefon">{profil.telefon}</span>
										) : null,
										<span key="status">
											{STATUS_LABELS[profilStatus(profil)]}
										</span>,
									]}
								/>
							</TableCell>
							<TableCell className={nurAbSm}>
								{rolleLabel(profilRolle(profil))}
							</TableCell>
							<TableCell className={nurAbSm}>{profil.telefon ?? "–"}</TableCell>
							<TableCell className={nurAbSm}>
								{STATUS_LABELS[profilStatus(profil)]}
							</TableCell>
							{kannBearbeiten && (
								<TableCell>
									<div className="flex justify-end gap-2">
										<ProfilDialog
											mode="edit"
											profil={profil}
											rolleAenderbar={rolleAenderbar}
											trigger={
												<Button
													variant="ghost"
													size="icon-sm"
													aria-label="Profil bearbeiten"
												>
													<Pencil />
												</Button>
											}
										/>
									</div>
								</TableCell>
							)}
						</TableRow>
					))}
				</TableBody>
			</Table>
			<TabellenFuss ausschnitt={ausschnitt} />
		</div>
	);
}
