// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { mergeRegister } from "@lexical/utils";
import { $getSelection, $isRangeSelection, COMMAND_PRIORITY_LOW, SELECTION_CHANGE_COMMAND } from "lexical";
import { $isListNode, $isListItemNode } from "@lexical/list";
import { $isHeadingNode, $isQuoteNode } from "@lexical/rich-text";
import { $isCodeNode } from "@lexical/code";
import { useCallback, useEffect } from "react";
import { cn } from "@/lib/common/utils";
import { useEditor } from "@/context/editor";

interface EditorToolbarProps {
	children?: React.ReactNode;
	className?: string;
}

const EditorToolbar: React.FC<EditorToolbarProps> = ({ children, className }) => {
	const [editor] = useLexicalComposerContext();
	const { setToolbarState, toolbarState } = useEditor();

	const updateToolbar = useCallback(() => {
		const selection = $getSelection();

		if ($isRangeSelection(selection)) {
			const newState: Partial<typeof toolbarState> = {
				isBold: selection.hasFormat("bold"),
				isItalic: selection.hasFormat("italic"),
				isUnderline: selection.hasFormat("underline")
			};

			const anchorNode = selection.anchor.getNode();
			let element = anchorNode.getKey() === "root" ? anchorNode : anchorNode.getTopLevelElementOrThrow();

			if ($isListItemNode(anchorNode)) {
				const parent = anchorNode.getParent();
				if (parent && $isListNode(parent)) {
					element = parent;
				}
			}

			if ($isListNode(element)) {
				newState.blockType = element.getListType();
			} else if ($isHeadingNode(element)) {
				const tag = element.getTag();
				// The toolbar only has h1 to h3, so smaller headings show as paragraph.
				newState.blockType = tag === "h1" || tag === "h2" || tag === "h3" ? tag : "paragraph";
			} else if ($isQuoteNode(element)) {
				newState.blockType = "quote";
			} else if ($isCodeNode(element)) {
				newState.blockType = "code";
				newState.codeLanguage = element.getLanguage() ?? "";
			} else {
				newState.blockType = "paragraph";
			}

			setToolbarState((prev) => ({
				...prev,
				...newState
			}));
		}
	}, [editor]);

	useEffect(() => {
		return mergeRegister(
			editor.registerUpdateListener(({ editorState }) => {
				editorState.read(updateToolbar, { editor });
			}),
			editor.registerCommand(
				SELECTION_CHANGE_COMMAND,
				() => {
					updateToolbar();
					return false;
				},
				COMMAND_PRIORITY_LOW
			)
		);
	}, [editor, updateToolbar]);

	return <div className={cn("bg-input flex items-center gap-1 rounded-t-xl border-b px-1", className)}>{children}</div>;
};

export default EditorToolbar;
