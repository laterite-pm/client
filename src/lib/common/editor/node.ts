// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import type { SerializedMentionNode } from "@/components/editor/plugins/mentions/node";
import type { SerializedTextNode, SerializedElementNode } from "lexical";

export type EditorNode = SerializedMentionNode | SerializedTextNode | SerializedElementNode;

export function isMentionNode(node: EditorNode): node is SerializedMentionNode {
	return node.type === "mention";
}

export function isTextNode(node: EditorNode): node is SerializedTextNode {
	return node.type === "text";
}

export function isElementNode(node: EditorNode): node is SerializedElementNode {
	return "children" in node && Array.isArray(node.children);
}

export function containsMention(node: EditorNode): boolean {
	return isMentionNode(node) || (isElementNode(node) && node.children.some((child) => containsMention(child as EditorNode)));
}
