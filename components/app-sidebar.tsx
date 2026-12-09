import { NavMain } from "@/components/nav-main";
import { NavUser } from "@/components/nav-user";
import { SidebarBrand } from "@/components/sidebar-brand";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
} from "@/components/ui/sidebar";
import { getCurrentProfil, getCurrentProfilEmail } from "@/lib/data/session";

export async function AppSidebar() {
	const [profil, email] = await Promise.all([
		getCurrentProfil(),
		getCurrentProfilEmail(),
	]);
	const user = { id: profil.id, name: profil.name ?? "Profil", email };

	return (
		<Sidebar variant="inset">
			<SidebarHeader>
				<SidebarBrand />
			</SidebarHeader>
			<SidebarContent>
				<NavMain />
			</SidebarContent>
			<SidebarFooter>
				<NavUser user={user} />
			</SidebarFooter>
		</Sidebar>
	);
}
