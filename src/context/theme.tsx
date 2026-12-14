// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { AuthContext } from "@/lib/common/auth";
import { createContext, useContext, useEffect, useState } from "react";
import { fetchSingle, sendServerRequest } from "@fetch";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { isTauri } from "@/lib/common/platform";
import { meQueryOptions } from "@/lib/common/permission";
import { useUpdateUserSettings } from "@/lib/common/user-settings";
import PageLoader from "@/components/layout/page-loader";
import { cn } from "@/lib/common/utils";
import fallbackTheme from "./fallback-theme";

export type Theme = {
	theme_id: string;
	theme_name: string;
	/** CSS variable declarations of the default light and dark variants */
	theme_preview_light: string | null;
	theme_preview_dark: string | null;
};

type ThemeEntry = {
	config: {
		themeType: "light" | "dark";
	};
	definition: string;
};

export type ThemeDefinition = {
	default: {
		dark: string;
		light: string;
		darkSidebarAndTopbar?: boolean;
	};
} & {
	[K in string as K extends "default" ? never : K]: ThemeEntry;
};

type Themes = {
	core: Theme[];
	custom: Theme[];
};

type ThemeProviderState = {
	/** The variant that is showing */
	activeThemeVariant: string;
	/** The variant the user chose: the name of a variant, or "system" to follow the light or dark mode of the device */
	selectedThemeVariant: string;
	selectThemeVariant: (variant: string) => void;
	themes?: Themes;
	activeThemeDefinition?: ThemeDefinition;
	setActiveTheme?: (theme: string) => void;
	activeTheme: string;
	themeType: "dark" | "light";
	setThemeType: (themeType: "dark" | "light") => void;
	darkSidebarAndTopbar: boolean;
	setDarkSidebarAndTopbar: (darkSidebarAndTopbar: boolean) => void;
	themeColor?: string;
};

const initialState: ThemeProviderState = {
	activeThemeVariant: "light",
	selectedThemeVariant: "system",
	selectThemeVariant: () => null,
	activeTheme: "default",
	themeType: "light",
	setThemeType: () => null,
	darkSidebarAndTopbar: false,
	setDarkSidebarAndTopbar: () => null
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

const fetchThemes = (auth: AuthContext) => fetchSingle<Themes>({ method: "GET", url: "/config/themes" }, auth);

const fetchTheme = async (themeId: string, auth: AuthContext) => {
	const result = await sendServerRequest<ThemeDefinition>({ method: "GET", url: "/config/themes/" + themeId }, auth);

	return result.match(
		(response) => response.data?.[0],
		(error) => {
			console.error(error);

			return fetchSingle<ThemeDefinition>({ method: "GET", url: "/config/themes/default" }, auth);
		}
	);
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const auth = useAuth();
	const updateSettings = useUpdateUserSettings();
	const { data: me, isPending: mePending } = useQuery({ ...meQueryOptions(auth), enabled: auth.authenticated === true });

	// The desktop app has no server to ask until an account is connected.
	const hasServer = !isTauri || !!auth.activeSession;
	const activeTheme = me?.settings.theme ?? "default";

	const { data: themes } = useQuery({ queryKey: ["config", "themes"], queryFn: () => fetchThemes(auth), enabled: hasServer });

	const { data: fetchedTheme, isPending: themePending } = useQuery({
		queryKey: ["config", "theme", activeTheme],
		// Resolving to null instead of disabling the query lets the fallback theme below apply.
		queryFn: () => (hasServer ? fetchTheme(activeTheme, auth) : null),
		// The theme is a setting of the user, so when someone is signed in it is not known before they are loaded.
		enabled: !(auth.authenticated === true && mePending),
		// Keep the current theme while switching, so the page loader does not show again.
		placeholderData: (previousTheme) => previousTheme,
		// fetchTheme already falls back to the default theme, and the desktop connect window has no server to retry against.
		retry: false
	});

	// fetchTheme resolves to null when the server does not respond. A proxy in front of the server can also
	// answer 200 with a page of its own (maintenance, SPA fallback), which arrives here as a string.
	const themeDefinition = fetchedTheme?.default ? fetchedTheme : themePending ? undefined : fallbackTheme;

	// The variant is a choice per device, so unlike the theme it is not a setting of the user.
	const [selectedThemeVariant, setSelectedThemeVariant] = useState(() => localStorage.getItem("themeVariant") || "system");
	const [systemThemeType, setSystemThemeType] = useState<"dark" | "light">(() => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
	const [themeType, setThemeTypeState] = useState<"dark" | "light">("light");
	const [themeColor, setThemeColor] = useState<string | undefined>(undefined);
	// Selecting a theme unsets the stored choice, so the theme's own default applies until the user toggles it again.
	const darkSidebarAndTopbar = me?.settings["theme-dark-chrome"] ?? themeDefinition?.default.darkSidebarAndTopbar ?? false;

	let activeThemeVariant = selectedThemeVariant;

	if (selectedThemeVariant === "system") {
		activeThemeVariant = themeDefinition?.default[systemThemeType] ?? systemThemeType;
	} else if (themeDefinition && (selectedThemeVariant === "default" || !(selectedThemeVariant in themeDefinition))) {
		// A variant the theme does not have falls back to the theme's default one of the type that was showing.
		activeThemeVariant = themeDefinition.default[themeType];
	}

	useEffect(() => {
		const prefersDark = window.matchMedia("(prefers-color-scheme: dark)");
		const followSystem = () => setSystemThemeType(prefersDark.matches ? "dark" : "light");

		prefersDark.addEventListener("change", followSystem);

		return () => prefersDark.removeEventListener("change", followSystem);
	}, []);

	useEffect(() => {
		if (themeDefinition) setThemeTypeState(themeDefinition[activeThemeVariant]?.config?.themeType ?? "light");
	}, [themeDefinition, activeThemeVariant]);

	useEffect(() => {
		document.documentElement.classList.add(activeThemeVariant);

		return () => document.documentElement.classList.remove(activeThemeVariant);
	}, [activeThemeVariant]);

	useEffect(() => {
		if (!themeDefinition) return;

		const chromeVariant = darkSidebarAndTopbar && auth.authenticated === true ? themeDefinition.default.dark : activeThemeVariant;
		const definition = themeDefinition[chromeVariant]?.definition ?? themeDefinition[activeThemeVariant]?.definition;
		if (!definition) return;

		// Resolve CSS color tokens (e.g. hsl/oklch) to rgb so mobile browsers apply them to the status bar.
		const probe = document.createElement("div");
		probe.style.cssText = definition;
		probe.style.backgroundColor = "var(--theme-100, var(--theme-0))";
		document.body.append(probe);
		const color = getComputedStyle(probe).backgroundColor;
		probe.remove();

		if (!color || color === "rgba(0, 0, 0, 0)") return;

		setThemeColor(color);

		let meta = document.querySelector("meta[name='theme-color']");
		if (!meta) {
			meta = document.createElement("meta");
			meta.setAttribute("name", "theme-color");
			document.head.append(meta);
		}
		document.querySelectorAll("meta[name='theme-color']").forEach((tag) => {
			if (tag !== meta) tag.remove();
		});
		meta.removeAttribute("media");
		meta.setAttribute("content", color);
	}, [themeDefinition, activeThemeVariant, darkSidebarAndTopbar, auth.authenticated]);

	const selectThemeVariant = (variant: string) => {
		localStorage.setItem("themeVariant", variant);
		setSelectedThemeVariant(variant);
	};

	const value = {
		themes: themes ?? undefined,
		activeTheme,
		activeThemeDefinition: themeDefinition,
		setActiveTheme: (theme: string) => updateSettings({ theme, "theme-dark-chrome": null }),
		activeThemeVariant,
		selectedThemeVariant,
		selectThemeVariant,
		themeType,
		setThemeType: (themeType: "dark" | "light") => {
			if (themeDefinition) selectThemeVariant(themeDefinition.default[themeType]);
		},
		darkSidebarAndTopbar,
		setDarkSidebarAndTopbar: (darkSidebarAndTopbar: boolean) => updateSettings({ "theme-dark-chrome": darkSidebarAndTopbar }),
		themeColor
	};

	return (
		<ThemeProviderContext.Provider value={value}>
			<PageLoader className={cn("absolute z-10000", !themePending && "pointer-events-none opacity-0 delay-500")} fallbackColors={!themeDefinition} />
			{themeDefinition && <style>{`:root {${themeDefinition[activeThemeVariant]?.definition ?? ""}}`}</style>}
			{children}
		</ThemeProviderContext.Provider>
	);
}

export const useTheme = () => useContext(ThemeProviderContext);
