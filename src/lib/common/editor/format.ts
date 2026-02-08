// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { EditorNode, isElementNode, isMentionNode, isTextNode } from "./node";

interface LexicalEditorState {
	root?: {
		children?: EditorNode[];
	};
}

/**
 * Extracts plain text from a Lexical editor JSON state.
 * Recursively traverses the node tree and concatenates all text content.
 *
 * @param lexicalJson - The Lexical editor state as a JSON object or string
 * @returns The plain text content
 */
export function lexicalToPlainText(lexicalJson: LexicalEditorState | string | undefined | null): string {
	if (!lexicalJson) return "";

	let parsed: LexicalEditorState;
	if (typeof lexicalJson === "string") {
		try {
			parsed = JSON.parse(lexicalJson);
		} catch {
			return "";
		}
	} else {
		parsed = lexicalJson;
	}

	function extractTextFromNode(node: EditorNode): string {
		if (isMentionNode(node)) {
			return "@" + node.displayName;
		}

		if (isTextNode(node)) {
			return node.text;
		}

		if (isElementNode(node)) {
			return node.children.map((child) => extractTextFromNode(child as EditorNode)).join("");
		}

		return "";
	}

	if (!parsed.root || !Array.isArray(parsed.root.children)) {
		return "";
	}

	return parsed.root.children.map(extractTextFromNode).join(" ").trim();
}
