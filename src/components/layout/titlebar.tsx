// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState, useLayoutEffect } from "react";
import { X, Maximize, Minus, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { platform } from "@tauri-apps/plugin-os";
import { cn } from "@/lib/common/utils";
import { useSidebar } from "@/context/sidebar";
import { isMacOS } from "@/lib/common/platform";
import { useLocation } from "@tanstack/react-router";
import { CommandPalette } from "./command-palette";
import { Button } from "../ui/button";
import { useTheme } from "@/context/theme";

const appWindow = getCurrentWindow();

const minimize = async () => {
	await appWindow.minimize();
};

const maximize = async () => {
	if (await appWindow.isMaximized()) {
		await appWindow.unmaximize();
	} else {
		await appWindow.maximize();
	}
};

const close = async () => {
	await appWindow.close();
};

const Titlebar = () => {
	const { pathname } = useLocation();
	const { open: sidebarOpen, setOpen: setSidebarOpen } = useSidebar();
	const { darkSidebarAndTopbar, activeThemeDefinition } = useTheme();
	const darkVariant = darkSidebarAndTopbar ? activeThemeDefinition?.default.dark : undefined;

	return (
		<div
			data-tauri-drag-region
			className={cn(
				"bg-background-surface border-border relative flex w-screen justify-between border-b transition-colors",
				darkVariant && `themevariant-${darkVariant} dark`,
				platform() === "macos" ? "h-8" : "h-9"
			)}
		>
			{darkVariant && activeThemeDefinition && <style>{`.themevariant-${darkVariant} {${activeThemeDefinition[darkVariant].definition}}`}</style>}

			{pathname !== "/connect" && (
				<div onClick={() => setSidebarOpen(!sidebarOpen)} className={cn("flex h-full items-center transition-[margin]", sidebarOpen ? "ml-58" : isMacOS ? "ml-20" : "ml-4.5")}>
					<Button variant="ghost" size="icon-xs" className="text-foreground">
						{sidebarOpen ? <PanelLeftClose /> : <PanelLeftOpen />}
						<span className="sr-only">{sidebarOpen ? "Close sidebar" : "Open sidebar"}</span>
					</Button>
				</div>
			)}

			{pathname !== "/connect" && (
				<div className="absolute inset-x-0 mx-auto flex h-full w-fit items-center">
					<CommandPalette size="small" />
				</div>
			)}

			<div>{platform() !== "macos" && <TitleBarButtons />}</div>
		</div>
	);
};

const TitleBarButtons = () => {
	const [closable, setClosable] = useState(false);
	const [maximizable, setMaximizable] = useState(false);
	const [minimizable, setMinimizable] = useState(false);

	useLayoutEffect(() => {
		(async function () {
			setClosable(await appWindow.isClosable());
			setMaximizable(await appWindow.isMaximizable());
			setMinimizable(await appWindow.isMinimizable());
		})();
	}, []);

	return (
		<div className="pointer-events-auto ml-auto flex h-full">
			{minimizable && (
				<div onClick={minimize} className="hover:bg-active-background-muted flex h-full cursor-pointer items-center justify-center px-2" id="titlebar-minimize">
					<Minus height={20} />
				</div>
			)}

			{maximizable && (
				<div onClick={maximize} className="hover:bg-active-background-muted flex h-full cursor-pointer items-center justify-center px-2" id="titlebar-maximize">
					<Maximize height={18} />
				</div>
			)}

			{closable && (
				<div onClick={close} className="flex h-full cursor-pointer items-center justify-center px-2 hover:bg-red-400 hover:text-white" id="titlebar-close">
					<X height={20} />
				</div>
			)}
		</div>
	);
};

export default Titlebar;
