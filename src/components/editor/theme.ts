// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import type { EditorThemeClasses } from "lexical";

const theme: EditorThemeClasses = {
	heading: {
		h1: "text-3xl font-bold tracking-tight mb-4 mt-6",
		h2: "text-2xl font-semibold tracking-tight mb-3 mt-6",
		h3: "text-xl font-semibold tracking-tight mb-2 mt-4",
		h4: "text-lg font-semibold tracking-tight mb-2 mt-4",
		h5: "text-lg font-semibold tracking-tight mb-2 mt-4",
		h6: "text-lg font-semibold tracking-tight mb-2 mt-4"
	},
	text: {
		bold: "font-bold",
		capitalize: "capitalize",
		italic: "italic",
		lowercase: "lowercase",
		uppercase: "uppercase",
		strikethrough: "line-through",
		underline: "underline",
		underlineStrikethrough: "underline line-through"
	},
	list: {
		checklist: "list-none",
		listitem: "ml-4 mb-1 text-foreground",
		listitemChecked: "pl-6 line-through text-foreground-muted",
		listitemUnchecked: "pl-6 text-foreground",
		nested: {
			listitem: "ml-6 list-none"
		},
		olDepth: ["list-decimal pl-5", "list-decimal pl-7", "list-decimal pl-9", "list-decimal pl-11", "list-decimal pl-13"],
		ul: "list-disc pl-5 marker:text-foreground-muted"
	},
	codeHighlight: {
		atrule: "text-warning",
		attr: "text-warning",
		boolean: "text-notice",
		builtin: "text-success",
		cdata: "text-foreground-muted",
		char: "text-success",
		class: "text-info",
		"class-name": "text-info",
		comment: "text-foreground-muted italic",
		constant: "text-notice",
		deleted: "text-danger",
		doctype: "text-foreground-muted",
		entity: "text-warning",
		function: "text-info",
		important: "text-primary font-bold",
		inserted: "text-success",
		keyword: "text-primary",
		namespace: "text-warning",
		number: "text-notice",
		operator: "text-foreground-muted",
		prolog: "text-foreground-muted",
		property: "text-notice",
		punctuation: "text-foreground-muted",
		regex: "text-warning",
		selector: "text-success",
		string: "text-success",
		symbol: "text-notice",
		tag: "text-primary",
		url: "text-warning",
		variable: "text-warning"
	},
	code: "block overflow-x-auto rounded bg-background-elevated p-3 my-2 font-mono text-sm",
	quote: "ml-2 text-foreground/80 border-l border-foreground-muted border-l-3 pl-2 my-4"
};

export default theme;
