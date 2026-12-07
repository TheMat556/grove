import { Pencil } from "lucide-react";
import { ListeLeer } from "@/components/liste-leer";
import { ListenFilter } from "@/components/listen-filter";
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
import {
	type FilterDefinition,
	filtereZeilen,
	filterOptionen,
	leseFilter,
	paramWert,
	restlicheParams,
	SUCH_PARAM,
	type SuchParams,
} from "@/lib/filter";
import { ProfilDialog } from "./profil-dialog";

export const PROFILE_FILTER_KEYS = ["rolle", "status"] as const;

const ROLLEN_LABELS: Record<string, string> = {
	admin: "Admin",
	mitarbeiter: "Mitarbeitend",
};
const STATUS_LABELS: Record<string, string> = {
	aktiv: "Aktiv",
	inaktiv: "Inaktiv",
};

type Profil = Awaited<ReturnType<typeof getProfile>>[number];
type FilterEingabe = { q?: string; filter: Record<string, string[]> };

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
					profil.telefon ?? "",
					ROLLEN_LABELS[profilRolle(profil)],
					STATUS_LABELS[profilStatus(profil)],
				],
				filter: { rolle: profilRolle, status: profilStatus },
			},
		),
		definitionen: [
			{
				key: "rolle",
				label: "Rolle",
				optionen: filterOptionen(profile, profilRolle, ROLLEN_LABELS),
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
		params,
		q: paramWert(params[SUCH_PARAM]) ?? "",
		aktiv: leseFilter(params, PROFILE_FILTER_KEYS),
	};
}

/** Suchfeld und Filter für die Kopfzeile. */
export async function ProfileFilter({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { profile, params, q, aktiv } = await ladeProfile(searchParams);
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
			weitereParams={restlicheParams(params, [
				SUCH_PARAM,
				...PROFILE_FILTER_KEYS,
			])}
		/>
	);
}

/** Profilliste als Tabelle mit Bearbeiten-Dialog je Zeile. */
export async function ProfileList({
	searchParams,
}: {
	searchParams: Promise<SuchParams>;
}) {
	const { profile, q, aktiv } = await ladeProfile(searchParams);

	if (profile.length === 0) {
		return (
			<p className="text-sm text-muted-foreground">
				Noch keine Profile vorhanden.
			</p>
		);
	}

	const { treffer } = filtereProfile(profile, { q, filter: aktiv });

	// Bewusst ohne Anlegen und Löschen: tb_profil.id == auth.users.id.
	// Profile entstehen beim Sign-up (DB-Trigger), Löschen würde den Auth-User
	// mitentfernen (FK ON DELETE CASCADE).
	if (treffer.length === 0) {
		return <ListeLeer>Keine Profile für Suche oder Filter gefunden.</ListeLeer>;
	}

	return (
		<div className="rounded-xl border">
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Name</TableHead>
						<TableHead>Rolle</TableHead>
						<TableHead>Telefon</TableHead>
						<TableHead>Status</TableHead>
						<TableHead className="text-right">Aktion</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{treffer.map((profil) => (
						<TableRow key={profil.id}>
							<TableCell className="font-medium">{profil.name}</TableCell>
							<TableCell>{ROLLEN_LABELS[profilRolle(profil)]}</TableCell>
							<TableCell>{profil.telefon ?? "–"}</TableCell>
							<TableCell>{STATUS_LABELS[profilStatus(profil)]}</TableCell>
							<TableCell>
								<div className="flex justify-end gap-2">
									<ProfilDialog
										mode="edit"
										profil={profil}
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
						</TableRow>
					))}
				</TableBody>
			</Table>
		</div>
	);
}
