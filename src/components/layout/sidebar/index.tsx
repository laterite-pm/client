// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { isTauri } from "@/lib/common/platform";
import { useParams } from "@tanstack/react-router";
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
import { Logo } from "../logo";

const Sidebar = () => {
	const { t } = useTranslation("sidebar");
	const { open, setOpen, pins } = useSidebar();
	const { darkSidebarAndTopbar, activeThemeDefinition } = useTheme();
	const darkVariant = darkSidebarAndTopbar ? activeThemeDefinition?.default.dark : undefined;
	const { project_id } = useParams({ strict: false });
	const currentProjectIsPinned = pins?.some((pin) => pin.pin_associated_id === project_id) ?? false;

	useEffect(() => {
		localStorage.setItem("sidebarOpen", JSON.stringify(open));
	}, [open]);

	const linkClicked = () => {
		// Get the root font size to convert rem to pixels
		const rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
		const maxWidth = 48 * rootFontSize; // 48 rem in pixels

		if (window.innerWidth < maxWidth) {
			setOpen(false);
		}
	};

	return (
		<div className={cn("absolute z-50 flex h-full w-screen md:relative md:w-auto", !open ? "pointer-events-none md:pointer-events-auto" : null)}>
			{darkVariant && activeThemeDefinition && <style>{`.themevariant-${darkVariant} {${activeThemeDefinition[darkVariant].definition}}`}</style>}

			<div
				className={cn(
					"bg-sidebar text-sidebar-foreground background border-border group flex h-full flex-col justify-between overflow-hidden border-r transition-all",
					darkVariant && `themevariant-${darkVariant} dark`,
					open ? "w-64 max-md:min-w-64" : "w-0 border-r-0 md:w-14 md:border-r"
				)}
			>
				<div className={cn("p-3 pt-4 pb-0 transition-all", !open && "-mt-8 p-0 opacity-0")}>{!isTauri && <CommandPalette variant="field" />}</div>

				<Menu className="p-3 pt-4 pb-0">
					<MenuSection>
						<MenuItem onClick={linkClicked} collapsed={!open} to="/app" icon="layout-grid">
							{t("dashboard")}
						</MenuItem>

						<MenuItem exactActiveMatch={false} suppressActive={currentProjectIsPinned} onClick={linkClicked} collapsed={!open} to="/app/projects" icon="folder-pen">
							{t("projects")}
						</MenuItem>

						<MenuItem exactActiveMatch={false} onClick={linkClicked} collapsed={!open} to="/app/tasks" icon="list-checks">
							{t("tasks")}
						</MenuItem>

						<MenuItem exactActiveMatch={false} onClick={linkClicked} collapsed={!open} to="/app/planner" icon="calendar">
							{t("planner")}
						</MenuItem>
					</MenuSection>
				</Menu>

				<SidebarPins onLinkClick={linkClicked} />

				<Menu className="grow justify-end p-3 pt-4 pb-0">
					<MenuSection>
						<SidebarNotifications />
					</MenuSection>
				</Menu>

				<div className="flex flex-col items-start gap-2 p-3 pt-2">
					<SidebarAccountMenu />
				</div>
			</div>

			<div onClick={() => setOpen(false)} className={cn("bg-sidebar-highlight/70 w-full backdrop-blur-[2px] md:hidden", open ? "block" : "hidden")}></div>
		</div>
	);
};

export default Sidebar;
