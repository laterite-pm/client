// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getRoot, $getSelection, $isRangeSelection, EditorState } from "lexical";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/common/utils";
import VimPlugin, { $getLineIndex, $getLines, $getOffset } from "./plugins/vim";

interface EditorStatusBarProps {
	vimMode: boolean;
	/** False while there are changes that have not been passed to the editor's `onChange` yet. */
	saved: boolean;
	/** Called by vim's :w and :q commands. */
	onSave?: () => void;
}

// An average adult reads about 200 words per minute.
const WORDS_PER_MINUTE = 200;

export const EditorStatusBar: React.FC<EditorStatusBarProps> = ({ vimMode, saved, onSave }) => {
	const [editor] = useLexicalComposerContext();
	const { t } = useTranslation();
	const [stats, setStats] = useState({ words: 0, characters: 0, selectedWords: 0, line: 1, column: 1 });

	useEffect(() => {
		const readStats = (editorState: EditorState) => {
			editorState.read(() => {
				const text = $getRoot().getTextContent();
				const selection = $getSelection();
				const lines = $getLines();
				const line = $isRangeSelection(selection) ? $getLineIndex(lines, selection.focus.getNode()) : -1;

				setStats({
					words: text.split(/\s+/).filter(Boolean).length,
					characters: text.replace(/\n/g, "").length,
					selectedWords: $isRangeSelection(selection) && !selection.isCollapsed() ? selection.getTextContent().split(/\s+/).filter(Boolean).length : 0,
					line: line + 1 || 1,
					column: $isRangeSelection(selection) && line !== -1 ? $getOffset(lines[line], selection.focus) + 1 : 1
				});
			});
		};

		readStats(editor.getEditorState());
		return editor.registerUpdateListener(({ editorState }) => readStats(editorState));
	}, [editor]);

	return (
		<div className="bg-background-surface text-muted-foreground sticky bottom-0 flex items-center justify-between gap-4 border-t px-4 py-2 text-xs">
			<div className="min-w-0 flex-1">{vimMode && <VimPlugin onSave={onSave} />}</div>

			<div className="flex items-center gap-4 tabular-nums">
				<span className={cn("flex items-center gap-1", !saved && "text-warning")}>
					{saved ? <Check className="h-3 w-3" /> : <Circle className="h-2 w-2 fill-current" />}
					{t(saved ? "common:editor-status.saved" : "common:editor-status.unsaved")}
				</span>

				<span>{t("common:editor-status.position", { line: stats.line, column: stats.column })}</span>

				<span>
					{t("common:editor-status.words", { count: stats.words })}
					{stats.selectedWords > 0 && ` (${t("common:editor-status.selected", { count: stats.selectedWords })})`}
				</span>

				<span>{t("common:editor-status.characters", { count: stats.characters })}</span>
				<span>{t("common:editor-status.reading-time", { count: Math.max(Math.ceil(stats.words / WORDS_PER_MINUTE), 1) })}</span>
			</div>
		</div>
	);
};
