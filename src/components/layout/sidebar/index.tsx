// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { isTauri } from "@/lib/common/platform";
import { useParams, useRouter } from "@tanstack/react-router";
import { cn } from "@/lib/common/utils";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSidebar } from "@/context/sidebar";
import { MenuItem, MenuSection, Menu } from "@/components/ui/menu";
import { CommandPalette } from "../command-palette";
import { useTheme } from "@/context/theme";
import SidebarPins from "./pins";
import SidebarNotifications from "./notifications";
import SidebarAccountMenu from "./account-menu";

const Sidebar = () => {
	const { t } = useTranslation("sidebar");
	const { open, setOpen, pins } = useSidebar();
	const { darkSidebarAndTopbar, activeThemeDefinition } = useTheme();
	const darkVariant = darkSidebarAndTopbar ? activeThemeDefinition?.default.dark : undefined;
	const router = useRouter();
	const { project_id } = useParams({ strict: false });
	const currentProjectIsPinned = pins?.some((pin) => pin.pin_associated_id === project_id) ?? false;

	useEffect(() => {
		localStorage.setItem("sidebarOpen", JSON.stringify(open));
	}, [open]);

	useEffect(() => {
		return router.subscribe("onBeforeNavigate", () => {
			// Below Tailwind's md breakpoint (48rem), the sidebar is a mobile overlay.
			if (!window.matchMedia("(min-width: 48rem)").matches) {
				setOpen(false);
			}
		});
	}, [router, setOpen]);

	return (
		<div className={cn("absolute inset-0 z-50 flex h-full w-full md:relative md:inset-auto md:w-auto", !open ? "pointer-events-none md:pointer-events-auto" : null)}>
			{darkVariant && activeThemeDefinition && <style>{`.themevariant-${darkVariant} {${activeThemeDefinition[darkVariant].definition}}`}</style>}

			<div
				className={cn(
					"bg-sidebar text-sidebar-foreground background border-border group flex h-full flex-col justify-between overflow-hidden border-r pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] transition-all",
					darkVariant && `themevariant-${darkVariant} dark`,
					open
						? "w-[calc(16rem+env(safe-area-inset-left))] pl-[env(safe-area-inset-left)] max-md:min-w-[calc(16rem+env(safe-area-inset-left))]"
						: "w-0 border-r-0 md:w-[calc(3.5rem+env(safe-area-inset-left))] md:border-r md:pl-[env(safe-area-inset-left)]"
				)}
			>
				{!isTauri && (
					<div className={cn("shrink-0 p-3 pt-4 pb-0 transition-all", !open && "-mt-8 p-0 opacity-0")}>
						<CommandPalette />
					</div>
				)}

				<div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
					<Menu className="p-3 pt-4 pb-0">
						<MenuSection>
							<MenuItem collapsed={!open} to="/app" icon="layout-grid">
								{t("dashboard")}
							</MenuItem>

							<MenuItem exactActiveMatch={false} suppressActive={currentProjectIsPinned} collapsed={!open} to="/app/projects" icon="folder-pen">
								{t("projects")}
							</MenuItem>

							<MenuItem exactActiveMatch={false} collapsed={!open} to="/app/tasks" icon="list-checks">
								{t("tasks")}
							</MenuItem>

							<MenuItem exactActiveMatch={false} collapsed={!open} to="/app/planner" icon="calendar">
								{t("planner")}
							</MenuItem>
						</MenuSection>
					</Menu>

					<SidebarPins />
				</div>

				<Menu className="shrink-0 p-3 pt-4 pb-0">
					<MenuSection>
						<SidebarNotifications />
					</MenuSection>
				</Menu>

				<div className="flex shrink-0 flex-col items-start gap-2 p-3 pt-2">
					<SidebarAccountMenu />
				</div>
			</div>

			<div onClick={() => setOpen(false)} className={cn("bg-sidebar-highlight/70 w-full backdrop-blur-[2px] md:hidden", open ? "block" : "hidden")}></div>
		</div>
	);
};

export default Sidebar;
