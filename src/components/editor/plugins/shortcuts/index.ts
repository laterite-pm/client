// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { HeadingTagType } from "@lexical/rich-text";
import { COMMAND_PRIORITY_NORMAL, FORMAT_ELEMENT_COMMAND, FORMAT_TEXT_COMMAND, INDENT_CONTENT_COMMAND, isModifierMatch, KEY_DOWN_COMMAND, OUTDENT_CONTENT_COMMAND } from "lexical";
import { useEffect } from "react";

import { useEditor } from "@/context/editor";
import { clearFormatting, formatBulletList, formatCheckList, formatCode, formatHeading, formatNumberedList, formatParagraph, formatQuote } from "../../toolbar/utils";
import {
	isCapitalize,
	isCenterAlign,
	isClearFormatting,
	isFormatBulletList,
	isFormatCheckList,
	isFormatCode,
	isFormatHeading,
	isFormatNumberedList,
	isFormatParagraph,
	isFormatQuote,
	isIndent,
	isInsertCodeBlock,
	isJustifyAlign,
	isLeftAlign,
	isLowercase,
	isOutdent,
	isRightAlign,
	isStrikeThrough,
	isSubscript,
	isSuperscript,
	isUppercase
} from "./shortcuts";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

export default function ShortcutsPlugin(): null {
	const [editor] = useLexicalComposerContext();
	const { toolbarState } = useEditor();

	useEffect(() => {
		const keyboardShortcutsHandler = (event: KeyboardEvent) => {
			// Short-circuit, a least one modifier must be set
			if (isModifierMatch(event, {})) {
				return false;
			} else if (isFormatParagraph(event)) {
				formatParagraph(editor);
			} else if (isFormatHeading(event)) {
				const { code } = event;
				const headingSize = `h${code[code.length - 1]}` as HeadingTagType;
				formatHeading(editor, toolbarState.blockType, headingSize);
			} else if (isFormatBulletList(event)) {
				formatBulletList(editor, toolbarState.blockType);
			} else if (isFormatNumberedList(event)) {
				formatNumberedList(editor, toolbarState.blockType);
			} else if (isFormatCheckList(event)) {
				formatCheckList(editor, toolbarState.blockType);
			} else if (isFormatCode(event)) {
				formatCode(editor, toolbarState.blockType);
			} else if (isFormatQuote(event)) {
				formatQuote(editor, toolbarState.blockType);
			} else if (isStrikeThrough(event)) {
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "strikethrough");
			} else if (isLowercase(event)) {
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "lowercase");
			} else if (isUppercase(event)) {
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "uppercase");
			} else if (isCapitalize(event)) {
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "capitalize");
			} else if (isIndent(event)) {
				editor.dispatchCommand(INDENT_CONTENT_COMMAND, undefined);
			} else if (isOutdent(event)) {
				editor.dispatchCommand(OUTDENT_CONTENT_COMMAND, undefined);
			} else if (isCenterAlign(event)) {
				editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "center");
			} else if (isLeftAlign(event)) {
				editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "left");
			} else if (isRightAlign(event)) {
				editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "right");
			} else if (isJustifyAlign(event)) {
				editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "justify");
			} else if (isSubscript(event)) {
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "subscript");
			} else if (isSuperscript(event)) {
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "superscript");
			} else if (isInsertCodeBlock(event)) {
				editor.dispatchCommand(FORMAT_TEXT_COMMAND, "code");
			} else if (isClearFormatting(event)) {
				clearFormatting(editor);
			} else {
				// No match for any of the event handlers
				return false;
			}
			event.preventDefault();
			return true;
		};

		return editor.registerCommand(KEY_DOWN_COMMAND, keyboardShortcutsHandler, COMMAND_PRIORITY_NORMAL);
	}, [editor, toolbarState.blockType]);

	return null;
}
