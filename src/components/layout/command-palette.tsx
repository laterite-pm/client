// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { CalendarIcon, FolderPen, LayoutGrid, ListChecks, Moon, PlusIcon, Search, Settings, Sun, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from "@/components/ui/command";
import { useTranslation } from "react-i18next";
import { useGlobalDialog } from "@/context/dialog";
import { useCallback, useState } from "react";
import { useShortcut, useShortcuts } from "@/context/shortcuts";
import { useNavigate } from "@tanstack/react-router";
import { useTheme } from "@/context/theme";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/common/utils";

interface CommandPaletteProps {
	triggerClassName?: string;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ triggerClassName }) => {
	const navigate = useNavigate();
	const [open, setOpen] = useState(false);
	const { t } = useTranslation();
	const { openNewProjectModal, openAccountSwitcher } = useGlobalDialog();
	const { displayShortcut } = useShortcuts();
	const { themeType, setThemeType } = useTheme();
	const nextThemeType = themeType === "dark" ? "light" : "dark";

	useShortcut("command-palette", () => {
		setOpen(true);
	});

	useShortcut("new-project", () => {
		openNewProjectModal();
		setOpen(false);
	});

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
					"group/command-palette bg-background/60 text-foreground-muted hover:border-primary/30 hover:bg-background-elevated hover:text-foreground border-border/70 text-2xs h-6 rounded-full border px-2 pr-1.5 font-medium shadow-xs [&>span]:gap-1.5",
					triggerClassName
				)}
			>
				<Search className="size-3" />

				<span>{t("common:search")}</span>

				<Kbd
					style={{ fontSize: "6px" }}
					className="bg-background-surface/80 border-border/70 group-hover/command-palette:text-foreground h-4 min-w-4 rounded-full border px-1 text-[0.55rem] leading-none tracking-normal"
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

							<CommandItem onSelect={() => selectAndClose(openNewProjectModal)}>
								<PlusIcon />
								<span>New Project</span>
								<CommandShortcut>{displayShortcut("new-project")}</CommandShortcut>
							</CommandItem>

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
