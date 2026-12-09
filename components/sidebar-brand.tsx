"use client";

import { TreePine } from "lucide-react";
import Link from "next/link";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@/components/ui/sidebar";

/** Kopf-Link der Sidebar; mobil schließt er nach der Navigation das Sheet. */
export function SidebarBrand() {
	const { isMobile, setOpenMobile } = useSidebar();

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<SidebarMenuButton
					size="lg"
					onClick={() => {
						if (isMobile) setOpenMobile(false);
					}}
					render={<Link href="/protected" />}
				>
					<div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
						<TreePine className="size-4" />
					</div>
					<span className="truncate font-semibold text-sm">Grove</span>
				</SidebarMenuButton>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
