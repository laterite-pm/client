// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { CalendarIcon, FolderPen, LayoutGrid, ListChecks, Moon, PlusIcon, Search, Settings, Sun, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";
import { useTranslation } from "react-i18next";
import { useGlobalDialog } from "@/context/dialog";
import { useCallback, useState } from "react";
import { useShortcut, useShortcuts } from "@/context/shortcuts";
import { useAuth } from "@auth";
import { useNavigate } from "@tanstack/react-router";
import { useTheme } from "@/context/theme";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/common/utils";

interface CommandPaletteProps {
	/** `default` fills the width of its container, `small` is the fixed-width titlebar trigger. */
	size?: "default" | "small";
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ size = "default" }) => {
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const { t } = useTranslation();
	const { openNewProjectDialog, openAccountSwitcher } = useGlobalDialog();
	const { displayShortcut } = useShortcuts();
	const { hasPermission } = useAuth();
	const { themeType, setThemeType } = useTheme();
	const nextThemeType = themeType === "dark" ? "light" : "dark";

	useShortcut("command-palette", () => {
		setOpen(true);
	});

	useShortcut(
		"new-project",
		() => {
			openNewProjectDialog();
			setOpen(false);
		},
		{ enabled: hasPermission("projects:create") }
	);

	useShortcut("switch-account", () => {
		openAccountSwitcher();
		setOpen(false);
	});

	useShortcut("navigate-settings", () => {
		navigate({ to: "/app/settings/appearance" });
	});

	const selectAndClose = useCallback((callback: () => void) => {
		callback();
		setOpen(false);
	}, []);

	return (
		<div className="flex items-center gap-4">
			<Button
				onClick={() => setOpen(true)}
				variant="ghost"
				size="xs"
				className={cn(
					"group/command-palette bg-background text-foreground-muted hover:bg-background hover:text-foreground border-border hover:border-input-border rounded-md border px-2 font-medium shadow-xs [&>span]:w-full",
					size === "small" && "text-2xs h-6 w-48 pr-1 [&>span]:gap-1.5",
					size === "default" && "h-8 w-full pr-1.5 text-xs [&>span]:gap-2"
				)}
			>
				<Search className={size === "small" ? "size-3" : "size-3.5"} />

				<span>{t("common:search")}</span>

				<Kbd
					className={cn(
						"bg-background-surface border-border group-hover/command-palette:text-foreground ml-auto rounded-sm border leading-none tracking-normal transition-colors",
						size === "small" && "h-4 min-w-4 px-1 text-[0.55rem]",
						size === "default" && "text-2xs h-5 min-w-5 px-1.5"
					)}
				>
					{displayShortcut("command-palette")}
				</Kbd>
			</Button>

			<CommandDialog open={open} onOpenChange={setOpen}>
				<Command>
					<CommandInput placeholder="Type a command or search..." />
					<CommandList>
						<CommandEmpty>No results found.</CommandEmpty>
						<CommandGroup heading="Navigation">
							<CommandItem onSelect={() => selectAndClose(() => navigate({ to: "/app" }))}>
								<LayoutGrid />
								<span>Dashboard</span>
							</CommandItem>

							<CommandItem onSelect={() => selectAndClose(() => navigate({ to: "/app/projects" }))}>
								<FolderPen />
								<span>Projects</span>
							</CommandItem>

							<CommandItem onSelect={() => selectAndClose(() => navigate({ to: "/app/tasks" }))}>
								<ListChecks />
								<span>Tasks</span>
							</CommandItem>

							<CommandItem onSelect={() => selectAndClose(() => navigate({ to: "/app/planner" }))}>
								<CalendarIcon />
								<span>Planner</span>
							</CommandItem>

							<CommandItem onSelect={() => selectAndClose(() => navigate({ to: "/app/settings/appearance" }))}>
								<Settings />
								<span>Settings</span>
								<CommandShortcut>{displayShortcut("navigate-settings")}</CommandShortcut>
							</CommandItem>
						</CommandGroup>

						<CommandSeparator />

						<CommandGroup heading="Actions">
							<CommandItem onSelect={() => selectAndClose(() => setThemeType(nextThemeType))}>
								{nextThemeType === "dark" ? <Moon /> : <Sun />}
								<span>Switch to {nextThemeType} mode</span>
							</CommandItem>

							{hasPermission("projects:create") && (
								<CommandItem onSelect={() => selectAndClose(openNewProjectDialog)}>
									<PlusIcon />
									<span>New Project</span>
									<CommandShortcut>{displayShortcut("new-project")}</CommandShortcut>
								</CommandItem>
							)}

							<CommandItem onSelect={() => selectAndClose(openAccountSwitcher)}>
								<Users />
								<span>Switch account</span>
								<CommandShortcut>{displayShortcut("switch-account")}</CommandShortcut>
							</CommandItem>
						</CommandGroup>
					</CommandList>
				</Command>
			</CommandDialog>
		</div>
	);
};
