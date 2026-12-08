// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { AuthContext } from "@/lib/common/auth";
import { createContext, useContext, useEffect, useState } from "react";
import { fetchSingle, sendServerRequest } from "@fetch";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { isTauri } from "@/lib/common/platform";
import { meQueryOptions } from "@/lib/common/permission";
import { useUpdateUserSettings } from "@/lib/common/user-settings";
import PageLoader from "@/components/layout/page-loader";
import { cn } from "@/lib/common/utils";
import fallbackTheme from "./fallback-theme";

type ThemeProviderProps = {
	children: React.ReactNode;
};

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
	activeThemeVariant: string;
	setActiveThemeVariant: (variant: string) => void;
	themes?: Themes;
	activeThemeDefinition?: ThemeDefinition;
	setActiveTheme?: (theme: string) => void;
	activeTheme: string;
	themeType: "dark" | "light";
	setThemeType: (themeType: "dark" | "light") => void;
	darkSidebarAndTopbar: boolean;
	setDarkSidebarAndTopbar: (darkSidebarAndTopbar: boolean) => void;
};

const initialState: ThemeProviderState = {
	activeThemeVariant: "light",
	setActiveThemeVariant: () => null,
	activeTheme: "default",
	themeType: "light",
	setThemeType: () => null,
	darkSidebarAndTopbar: false,
	setDarkSidebarAndTopbar: () => null
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

const fetchThemes = async (authContext: AuthContext) => {
	return await fetchSingle<Themes>(
		{
			method: "GET",
			url: "/config/themes"
		},
		authContext
	);
};

const fetchTheme = async (themeId: string, authContext: AuthContext) => {
	const r = await sendServerRequest<ThemeDefinition>(
		{
			method: "GET",
			url: "/config/themes/" + themeId
		},
		authContext
	);

	return r.match(
		(d) => d.data?.[0],
		async (err) => {
			console.error(err);

			return await fetchSingle<ThemeDefinition>(
				{
					method: "GET",
					url: "/config/themes/default"
				},
				authContext
			);
		}
	);
};

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const updateSettings = useUpdateUserSettings();
	const { data: me, isPending: mePending } = useQuery({ ...meQueryOptions(auth), enabled: auth.authenticated === true });
	const [themeType, setThemeTypeState] = useState<ThemeProviderState["themeType"]>("light");

	// The theme is a setting of the user, so when someone is signed in it is not known before they are loaded.
	const waitingForUser = auth.authenticated === true && mePending;
	const activeTheme = me?.settings.theme ?? "default";

	// The desktop app has no server to ask until an account is connected.
	const hasServer = !isTauri || !!auth.activeSession;

	const { data: themes } = useQuery({
		queryKey: ["config", "themes"],
		queryFn: () => fetchThemes(auth),
		enabled: hasServer
	});

	const { data: fetchedTheme, isPending: themePending } = useQuery({
		queryKey: ["config", "theme", activeTheme],
		// Resolving to null instead of disabling the query lets the fallback theme below apply.
		queryFn: () => (hasServer ? fetchTheme(activeTheme, auth) : null),
		enabled: !waitingForUser,
		// Keep the current theme while switching, so the page loader does not show again.
		placeholderData: (previousTheme) => previousTheme,
		// fetchTheme already falls back to the default theme, and the desktop connect window has no server to retry against.
		retry: false
	});

	// fetchTheme resolves to null when the server does not respond.
	const singleTheme = fetchedTheme ?? (themePending ? undefined : fallbackTheme);

	const storedVariant = me?.settings["theme-variant"] ?? "light";
	// A variant the theme does not have falls back to the theme's default one of the type that was showing.
	const activeThemeVariant = singleTheme && (storedVariant === "default" || !(storedVariant in singleTheme)) ? singleTheme.default[themeType] : storedVariant;

	useEffect(() => {
		if (singleTheme) setThemeTypeState(singleTheme[activeThemeVariant]?.config?.themeType ?? "light");
	}, [singleTheme, activeThemeVariant]);

	useEffect(() => {
		const variant = activeThemeVariant || "light";

		const root = window.document.documentElement;
		if (singleTheme) {
			root.classList.remove(...Object.keys(singleTheme).filter((themeVariant) => themeVariant !== "default"));
		}

		// if (theme === "system") {
		// 	const systemTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
		//
		// 	root.classList.add(systemTheme);
		// 	return;
		// }

		root.classList.add(variant);

		return () => {
			root.classList.remove(variant);
		};
	}, [activeThemeVariant, singleTheme]);

	// Selecting a theme unsets the stored choice, so the theme's own default applies until the user toggles it again.
	const darkSidebarAndTopbar = me?.settings["theme-dark-chrome"] ?? singleTheme?.default.darkSidebarAndTopbar ?? false;

	const value = {
		darkSidebarAndTopbar,
		setDarkSidebarAndTopbar: (darkSidebarAndTopbar: boolean) => updateSettings({ "theme-dark-chrome": darkSidebarAndTopbar }),
		activeThemeVariant,
		themes: themes ?? undefined,
		activeThemeDefinition: singleTheme ?? undefined,
		activeTheme,
		setActiveTheme: async (theme: string) => {
			// The variant is saved along, as the one showing may not exist in the new theme.
			const definition = await queryClient.query({ queryKey: ["config", "theme", theme], queryFn: () => fetchTheme(theme, auth) });

			updateSettings({
				theme,
				"theme-variant": definition && activeThemeVariant in definition ? activeThemeVariant : definition?.default[themeType],
				"theme-dark-chrome": null
			});
		},
		themeType,
		setThemeType: (themeType: "dark" | "light") => {
			const variant = singleTheme?.default[themeType];
			if (!variant) return;

			updateSettings({ "theme-variant": variant });
		},
		setActiveThemeVariant: (variant: string) => updateSettings({ "theme-variant": variant })
	};

	return (
		<ThemeProviderContext.Provider {...props} value={value}>
			<PageLoader className={cn("absolute z-10000", !themePending && "pointer-events-none opacity-0 delay-500")} fallbackColors={!singleTheme} />
			{singleTheme && <style>{`:root {${singleTheme?.[activeThemeVariant]?.definition ?? ""}}`}</style>}
			{children}
		</ThemeProviderContext.Provider>
	);
}

export const useTheme = () => {
	const context = useContext(ThemeProviderContext);

	if (context === undefined) throw new Error("useTheme must be used within a ThemeProvider");

	return context;
};
