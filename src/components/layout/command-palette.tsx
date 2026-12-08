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
	/** `pill` is the compact titlebar trigger, `field` a full-width search field. */
	variant?: "pill" | "field";
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ variant = "pill" }) => {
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
					"group/command-palette text-foreground-muted hover:text-foreground border font-medium shadow-xs",
					variant === "pill" && "bg-background/60 hover:border-primary/30 hover:bg-background-elevated border-border/70 text-2xs h-6 rounded-full px-2 pr-1.5 [&>span]:gap-1.5",
					variant === "field" && "bg-background hover:bg-background border-border hover:border-input-border h-8 w-full rounded-md px-2 pr-1.5 text-xs [&>span]:w-full [&>span]:gap-2"
				)}
			>
				<Search className={variant === "field" ? "size-3.5" : "size-3"} />

				<span>{t("common:search")}</span>

				<Kbd
					style={variant === "pill" ? { fontSize: "6px" } : undefined}
					className={cn(
						"group-hover/command-palette:text-foreground border leading-none tracking-normal",
						variant === "pill" && "bg-background-surface/80 border-border/70 h-4 min-w-4 rounded-full px-1 text-[0.55rem]",
						variant === "field" && "bg-background-surface border-border text-2xs ml-auto h-5 min-w-5 rounded-sm px-1.5"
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
