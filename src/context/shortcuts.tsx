// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createContext, useContext } from "react";
import { formatForDisplay, formatHotkeySequence, HotkeySequence, RegisterableHotkey, useHotkey, useHotkeySequence } from "@tanstack/react-hotkeys";

export interface ShortcutContext {
	shortcuts: Record<string, RegisterableHotkey | HotkeySequence>;
	displayShortcut: (shortcut: Shortcut) => string;
}

const ShortcutContext = createContext<ShortcutContext | null>(null);

// TODO - Save to database
const shortcuts = {
	"command-palette": "/",
	"new-project": "Mod+Shift+P",
	"new-task": "Mod+N",
	"new-task-section": "Mod+Shift+N",
	"local-search": "Mod+F",
	"navigate-settings": ["G", "S"],
	"toggle-sidebar": "Mod+B",
	"schedule-open-task": "Mod+Shift+S",
	"trash-open-task": "Mod+Backspace",
	"switch-account": "Mod+Shift+U"
} satisfies Record<string, RegisterableHotkey | HotkeySequence>;

type Shortcut = keyof typeof shortcuts;

export function ShortcutProvider({ children }: { children: React.ReactNode }) {
	function displayShortcut(shortcut: Shortcut) {
		const value = shortcuts[shortcut];
		if (Array.isArray(value)) {
			return formatHotkeySequence(value);
		}
		return formatForDisplay(value, { separatorToken: "" });
	}

	return <ShortcutContext.Provider value={{ shortcuts, displayShortcut }}>{children}</ShortcutContext.Provider>;
}

type TailArgs<T extends (...args: any[]) => any> = T extends (first: any, ...rest: infer R) => any ? R : never;
export function useShortcut(shortcut: Shortcut, ...args: TailArgs<typeof useHotkey>) {
	const context = useContext(ShortcutContext);

	if (!context) {
		throw new Error("useShortcut must be used within an ShortcutProvider");
	}

	const value = shortcuts[shortcut];

	// Every call site passes a literal key, so this always takes the same branch.
	// eslint-disable-next-line react-hooks/rules-of-hooks
	return Array.isArray(value) ? useHotkeySequence(value, ...args) : useHotkey(value, ...args);
}

export function useShortcuts() {
	const context = useContext(ShortcutContext);

	if (!context) {
		throw new Error("useShortcuts must be used within an ShortcutProvider");
	}

	return context;
}
