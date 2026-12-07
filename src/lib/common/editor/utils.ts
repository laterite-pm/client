// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { $getRoot } from "lexical";

export function isEditorEmpty(): boolean {
	const root = $getRoot();
	const children = root.getChildren();

	if (children.length === 0) {
		return true;
	}

	// Common case: a single empty paragraph
	if (
		children.length === 1 &&
		children[0].getTextContent().trim() === ""
	) {
		return true;
	}

	return false;
}
