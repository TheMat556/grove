"use client";

import {
	CalendarCheck,
	CalendarDays,
	LayoutDashboard,
	type LucideIcon,
	MapPin,
	Package,
	Receipt,
	Settings,
	Tag,
	TreePine,
	User,
	Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	SidebarGroup,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar";

export type NavItem = {
	title: string;
	url: string;
	icon: LucideIcon;
};

export function isActive(pathname: string, url: string) {
	return url === "/protected" ? pathname === url : pathname.startsWith(url);
}

const items: NavItem[] = [
	{ title: "Dashboard", url: "/protected", icon: LayoutDashboard },
	{ title: "Saisons", url: "/protected/saisons", icon: CalendarDays },
	{ title: "Stände", url: "/protected/staende", icon: TreePine },
	{ title: "Produkte", url: "/protected/produkte", icon: Package },
	{ title: "Kunden", url: "/protected/kunden", icon: Users },
	{ title: "Verkäufe", url: "/protected/verkaeufe", icon: Receipt },
	{
		title: "Reservierungen",
		url: "/protected/reservierungen",
		icon: CalendarCheck,
	},
	{
		title: "Einsätze",
		url: "/protected/einsaetze",
		icon: MapPin,
	},
	{
		title: "Preisempfehlungen",
		url: "/protected/preisempfehlungen",
		icon: Tag,
	},
	{ title: "Profile", url: "/protected/profile", icon: User },
	{ title: "Einstellungen", url: "/protected/einstellungen", icon: Settings },
];

export function NavMain() {
	const pathname = usePathname();
	const { isMobile, setOpenMobile } = useSidebar();

	// Mobil schließt das Sheet nach der Navigation; Desktop lässt die Sidebar offen.
	function schliesseMobil() {
		if (isMobile) setOpenMobile(false);
	}

	return (
		<SidebarGroup>
			<SidebarMenu className="gap-1">
				{items.map((item) => (
					<SidebarMenuItem key={item.title}>
						<SidebarMenuButton
							tooltip={item.title}
							isActive={isActive(pathname, item.url)}
							className="font-semibold text-muted-foreground data-active:font-semibold"
							onClick={schliesseMobil}
							render={<Link href={item.url} />}
						>
							<item.icon />
							<span>{item.title}</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				))}
			</SidebarMenu>
		</SidebarGroup>
	);
}
