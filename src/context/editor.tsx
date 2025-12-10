// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createContext, useCallback, useContext, useState } from "react";

export const blockTypes = {
	bullet: "Bulleted List",
	check: "Check List",
	code: "Code Block",
	h1: "Heading 1",
	h2: "Heading 2",
	h3: "Heading 3",
	number: "Numbered List",
	paragraph: "Normal",
	quote: "Quote"
};

const initialToolbarState = {
	isBold: false,
	isItalic: false,
	isUnderline: false,
	blockType: "paragraph" as keyof typeof blockTypes,
	codeLanguage: ""
};

type ToolbarState = typeof initialToolbarState;
type ToolbarStateKey = keyof ToolbarState;
type ToolbarStateValue<Key extends ToolbarStateKey> = ToolbarState[Key];

export interface EditorContext {
	toolbarState: ToolbarState;
	setToolbarState: React.Dispatch<React.SetStateAction<ToolbarState>>;
	updateToolbarState<Key extends ToolbarStateKey>(key: Key, value: ToolbarStateValue<Key>): void;
}

const EditorContext = createContext<EditorContext | null>(null);

export function EditorProvider({ children }: { children: React.ReactNode }) {
	const [toolbarState, setToolbarState] = useState(initialToolbarState);

	const updateToolbarState = useCallback(<Key extends ToolbarStateKey>(key: Key, value: ToolbarStateValue<Key>) => {
		setToolbarState((prev) => ({
			...prev,
			[key]: value
		}));
	}, []);

	return <EditorContext.Provider value={{ toolbarState, updateToolbarState, setToolbarState }}>{children}</EditorContext.Provider>;
}

export function useEditor() {
	const context = useContext(EditorContext);

	if (!context) {
		throw new Error("useEditor must be used within an EditorProvider");
	}

	return context;
}
