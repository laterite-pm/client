// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { $getRoot, $isDecoratorNode, $isElementNode } from "lexical";

export function isEditorEmpty(): boolean {
	const root = $getRoot();
	const children = root.getChildren();

	if (children.length === 0) {
		return true;
	}

	// Common case: a single empty paragraph. Images have no text, but a paragraph with one is not empty.
	if (
		children.length === 1 &&
		children[0].getTextContent().trim() === "" &&
		!($isElementNode(children[0]) && children[0].getChildren().some($isDecoratorNode))
	) {
		return true;
	}

	return false;
}
