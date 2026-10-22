// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { $isCodeNode } from "@lexical/code";
import { $generateNodesFromMarkdownString, Transformer } from "@lexical/markdown";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getSelection, $isRangeSelection, COMMAND_PRIORITY_LOW, PASTE_COMMAND } from "lexical";
import { useEffect } from "react";

// Code blocks, headings, quotes, lists, check lists, bold, italic and strikethrough.
const MARKDOWN_PATTERN = /^\s*(```|#{1,6} |> |[-*+] |\d+\. )|\*\*[^*\n]+\*\*|~~[^~\n]+~~|(^|\s)\*[^*\s][^*\n]*\*/m;

interface MarkdownPastePluginProps {
	transformers: Transformer[];
}

/**
 * Converts pasted plain text that contains markdown into rich text. Other pastes, like copies from
 * the editor itself, text without markdown or text pasted into a code block, are left to Lexical.
 */
export default function MarkdownPastePlugin({ transformers }: MarkdownPastePluginProps) {
	const [editor] = useLexicalComposerContext();

	useEffect(() => {
		return editor.registerCommand(
			PASTE_COMMAND,
			(event) => {
				if (!(event instanceof ClipboardEvent) || !event.clipboardData) return false;
				// Copies from a Lexical editor already carry their formatting.
				if (event.clipboardData.types.includes("application/x-lexical-editor")) return false;

				const text = event.clipboardData.getData("text/plain");
				if (!MARKDOWN_PATTERN.test(text)) return false;

				const selection = $getSelection();
				if (!$isRangeSelection(selection)) return false;
				// Text pasted into a code block is code, even when it looks like markdown.
				if ($isCodeNode(selection.anchor.getNode().getTopLevelElement())) return false;

				event.preventDefault();
				selection.insertNodes($generateNodesFromMarkdownString(text, transformers));
				return true;
			},
			COMMAND_PRIORITY_LOW
		);
	}, [editor, transformers]);

	return null;
}
