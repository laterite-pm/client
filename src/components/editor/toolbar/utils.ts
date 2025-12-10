// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { $createCodeNode } from "@lexical/code";
import { INSERT_CHECK_LIST_COMMAND, INSERT_ORDERED_LIST_COMMAND, INSERT_UNORDERED_LIST_COMMAND } from "@lexical/list";
import { $isDecoratorBlockNode } from "@lexical/react/LexicalDecoratorBlockNode";
import { $createHeadingNode, $createQuoteNode, $isHeadingNode, $isQuoteNode, HeadingTagType } from "@lexical/rich-text";
import { $setBlocksType } from "@lexical/selection";
import { $isTableSelection } from "@lexical/table";
import { $getNearestBlockElementAncestorOrThrow } from "@lexical/utils";
import { $addUpdateTag, $createParagraphNode, $getSelection, $isRangeSelection, $isTextNode, LexicalEditor, SKIP_DOM_SELECTION_TAG, SKIP_SELECTION_FOCUS_TAG } from "lexical";

export const formatParagraph = (editor: LexicalEditor) => {
	editor.update(() => {
		$addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
		const selection = $getSelection();
		$setBlocksType(selection, () => $createParagraphNode());
	});
};

export const formatHeading = (editor: LexicalEditor, blockType: string, headingSize: HeadingTagType) => {
	if (blockType !== headingSize) {
		editor.update(() => {
			$addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
			const selection = $getSelection();
			$setBlocksType(selection, () => $createHeadingNode(headingSize));
		});
	}
};

export const formatBulletList = (editor: LexicalEditor, blockType: string) => {
	if (blockType !== "bullet") {
		editor.update(() => {
			$addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
			editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
		});
	} else {
		formatParagraph(editor);
	}
};

export const formatCheckList = (editor: LexicalEditor, blockType: string) => {
	if (blockType !== "check") {
		editor.update(() => {
			$addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
			editor.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
		});
	} else {
		formatParagraph(editor);
	}
};

export const formatNumberedList = (editor: LexicalEditor, blockType: string) => {
	if (blockType !== "number") {
		editor.update(() => {
			$addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
			editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
		});
	} else {
		formatParagraph(editor);
	}
};

export const formatQuote = (editor: LexicalEditor, blockType: string) => {
	if (blockType !== "quote") {
		editor.update(() => {
			$addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
			const selection = $getSelection();
			$setBlocksType(selection, () => $createQuoteNode());
		});
	}
};

export const formatCode = (editor: LexicalEditor, blockType: string) => {
	if (blockType !== "code") {
		editor.update(() => {
			$addUpdateTag(SKIP_SELECTION_FOCUS_TAG);
			let selection = $getSelection();
			if (!selection) {
				return;
			}
			if (!$isRangeSelection(selection) || selection.isCollapsed()) {
				$setBlocksType(selection, () => $createCodeNode());
			} else {
				const textContent = selection.getTextContent();
				const codeNode = $createCodeNode();
				selection.insertNodes([codeNode]);
				selection = $getSelection();
				if ($isRangeSelection(selection)) {
					selection.insertRawText(textContent);
				}
			}
		});
	}
};

export const clearFormatting = (editor: LexicalEditor, skipRefocus: boolean = false) => {
	editor.update(() => {
		if (skipRefocus) {
			$addUpdateTag(SKIP_DOM_SELECTION_TAG);
		}
		const selection = $getSelection();
		if ($isRangeSelection(selection) || $isTableSelection(selection)) {
			const anchor = selection.anchor;
			const focus = selection.focus;
			const nodes = selection.getNodes();
			const extractedNodes = selection.extract();

			if (anchor.key === focus.key && anchor.offset === focus.offset) {
				return;
			}

			nodes.forEach((node, idx) => {
				// We split the first and last node by the selection
				// So that we don"t format unselected text inside those nodes
				if ($isTextNode(node)) {
					// Use a separate variable to ensure TS does not lose the refinement
					let textNode = node;
					if (idx === 0 && anchor.offset !== 0) {
						textNode = textNode.splitText(anchor.offset)[1] || textNode;
					}
					if (idx === nodes.length - 1) {
						textNode = textNode.splitText(focus.offset)[0] || textNode;
					}
					/**
					 * If the selected text has one format applied
					 * selecting a portion of the text, could
					 * clear the format to the wrong portion of the text.
					 *
					 * The cleared text is based on the length of the selected text.
					 */
					// We need this in case the selected text only has one format
					const extractedTextNode = extractedNodes[0];
					if (nodes.length === 1 && $isTextNode(extractedTextNode)) {
						textNode = extractedTextNode;
					}

					if (textNode.__style !== "") {
						textNode.setStyle("");
					}
					if (textNode.__format !== 0) {
						textNode.setFormat(0);
					}
					const nearestBlockElement = $getNearestBlockElementAncestorOrThrow(textNode);
					if (nearestBlockElement.__format !== 0) {
						nearestBlockElement.setFormat("");
					}
					if (nearestBlockElement.__indent !== 0) {
						nearestBlockElement.setIndent(0);
					}
					node = textNode;
				} else if ($isHeadingNode(node) || $isQuoteNode(node)) {
					node.replace($createParagraphNode(), true);
				} else if ($isDecoratorBlockNode(node)) {
					node.setFormat("");
				}
			});
		}
	});
};
