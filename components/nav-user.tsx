"use client";

import { ChevronsUpDown, LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar";
import { seitenCacheLeeren } from "@/lib/pwa-cache";
import { createClient } from "@/lib/supabase/client";

type NavUserProps = {
	user: { id: string; name: string; email: string };
};

function initials(user: NavUserProps["user"]) {
	return (user.name || user.email || "?")
		.split(/\s+/)
		.slice(0, 2)
		.map((part) => part[0]?.toUpperCase() ?? "")
		.join("");
}

function UserIdentity({ user }: NavUserProps) {
	return (
		<>
			<Avatar className="h-8 w-8 rounded-lg">
				<AvatarFallback className="rounded-lg">{initials(user)}</AvatarFallback>
			</Avatar>
			<div className="grid flex-1 text-left text-sm leading-tight">
				<span className="truncate font-medium">{user.name}</span>
				<span className="truncate text-xs">{user.email}</span>
			</div>
		</>
	);
}

export function NavUser({ user }: NavUserProps) {
	const router = useRouter();
	const { isMobile, setOpenMobile } = useSidebar();

	const signOut = async () => {
		const supabase = createClient();
		await supabase.auth.signOut();
		// Zwischengespeicherte Seiten enthalten Kontodaten: nach dem Abmelden
		// dürfen sie nicht mehr aus dem Service-Worker-Cache kommen.
		await seitenCacheLeeren();
		router.push("/auth/login");
	};

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton
								size="lg"
								className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
							/>
						}
					>
						<UserIdentity user={user} />
						<ChevronsUpDown className="ml-auto size-4" />
					</DropdownMenuTrigger>
					<DropdownMenuContent
						className="min-w-56 rounded-lg"
						side={isMobile ? "bottom" : "right"}
						align="end"
						sideOffset={4}
					>
						{/* Bewusst kein DropdownMenuLabel: das ist Base UIs
						    GroupLabel und wirft ohne umgebende DropdownMenuGroup. */}
						<div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
							<UserIdentity user={user} />
						</div>
						<DropdownMenuItem
							render={<Link href="/protected/profile" />}
							onClick={() => {
								if (isMobile) setOpenMobile(false);
							}}
						>
							<UserRound />
							Mein Profil
						</DropdownMenuItem>
						<DropdownMenuSeparator />
						{/* Kein render={<button>}: Menu.Item ist selbst der
						    klickbare Menüpunkt (Base UI warnt sonst nativeButton). */}
						<DropdownMenuItem onClick={signOut}>
							<LogOut />
							Abmelden
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
