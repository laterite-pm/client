// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $dfs } from "@lexical/utils";
import {
	$copyNode,
	$getRoot,
	$getSelection,
	$isElementNode,
	$isRangeSelection,
	$isRootNode,
	$isTextNode,
	COMMAND_PRIORITY_CRITICAL,
	ElementNode,
	LexicalNode,
	INDENT_CONTENT_COMMAND,
	KEY_DOWN_COMMAND,
	OUTDENT_CONTENT_COMMAND,
	PointType,
	REDO_COMMAND,
	UNDO_COMMAND
} from "lexical";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/common/utils";

type Mode = "normal" | "insert" | "visual" | "visual line";

/** A cursor position as an index into `$getLines()` and an offset into that line's text. */
interface Position {
	line: number;
	offset: number;
}

/** Where a motion lands. Inclusive motions like `e` and `f` also cover the character they land on. */
interface Target extends Position {
	inclusive: boolean;
	linewise: boolean;
}

const MOTIONS = ["h", "l", "j", "k", "w", "W", "b", "B", "e", "E", "0", "^", "$", "gg", "G", "f", "F", "t", "T", ";", ","];
const FIND_MOTIONS = ["f", "F", "t", "T"];
const TEXT_OBJECTS = ["w", "W", "p", '"', "'", "`", "(", ")", "b", "[", "]", "{", "}", "B", "<", ">"];
const BRACKETS: Record<string, [string, string]> = {
	"(": ["(", ")"],
	")": ["(", ")"],
	b: ["(", ")"],
	"[": ["[", "]"],
	"]": ["[", "]"],
	"{": ["{", "}"],
	"}": ["{", "}"],
	B: ["{", "}"],
	"<": ["<", ">"],
	">": ["<", ">"]
};

/** Returns every block that holds text, like paragraphs, headings and list items, in document order. */
export function $getLines(): ElementNode[] {
	return $dfs($getRoot())
		.map(({ node }) => node)
		.filter(
			(node): node is ElementNode =>
				$isElementNode(node) && !$isRootNode(node) && !node.isInline() && !node.getChildren().some((child) => $isElementNode(child) && !child.isInline())
		);
}

export function $getLineIndex(lines: ElementNode[], node: LexicalNode): number {
	return lines.findIndex((line) => line.is(node) || line.isParentOf(node));
}

/** Converts a Lexical point to an offset into the text of `line`. */
export function $getOffset(line: ElementNode, point: PointType): number {
	let offset = 0;
	for (const { node } of $dfs(line)) {
		if (point.type === "text" && node.getKey() === point.key) return offset + point.offset;
		if (point.type === "element" && node.getParent()?.getKey() === point.key && node.getIndexWithinParent() === point.offset) return offset;
		if (!$isElementNode(node)) offset += node.getTextContentSize();
	}
	return offset;
}

/** Moves a Lexical point to an offset into the text of `line`. Mentions and images can only be stepped over, not into. */
function $setPoint(point: PointType, line: ElementNode, offset: number) {
	let start = 0;
	for (const { node } of $dfs(line)) {
		if ($isElementNode(node)) continue;
		const size = node.getTextContentSize();
		if ($isTextNode(node) && offset <= start + size) {
			point.set(node.getKey(), offset - start, "text");
			return;
		}
		if (!$isTextNode(node) && offset < start + size) {
			const parent = node.getParentOrThrow();
			point.set(parent.getKey(), node.getIndexWithinParent() + (offset > start ? 1 : 0), "element");
			return;
		}
		start += size;
	}
	const parent = line.getLastDescendant()?.getParent() ?? line;
	point.set(parent.getKey(), parent.getChildrenSize(), "element");
}

/** Groups characters like vim does: whitespace, word characters and punctuation. `W` style words only split on whitespace. */
function charClass(char: string | undefined, bigWord: boolean): number {
	if (char === undefined || /\s/.test(char)) return 0;
	if (bigWord || /\w/.test(char)) return 1;
	return 2;
}

function firstNonBlank(text: string): number {
	const offset = text.search(/\S/);
	return offset === -1 ? 0 : offset;
}

/**
 * Resolves a motion from `from`. Returns null when the motion can not move, like `f` without a match.
 * With `forOperator`, word motions stop at the end of the line like they do for `dw` in vim.
 */
function resolveMotion(motion: string, texts: string[], from: Position, count: number, find: { motion: string; char: string } | null, forOperator: boolean): Target | null {
	let { line, offset } = from;
	let inclusive = false;
	let linewise = false;

	for (let i = 0; i < count; i++) {
		const text = texts[line];

		if (motion === "h") {
			offset = Math.max(offset - 1, 0);
		} else if (motion === "l") {
			offset = Math.min(offset + 1, text.length);
		} else if (motion === "j" || motion === "k") {
			line = Math.min(Math.max(line + (motion === "j" ? 1 : -1), 0), texts.length - 1);
			offset = Math.min(from.offset, Math.max(texts[line].length - 1, 0));
			linewise = true;
		} else if (motion === "0") {
			offset = 0;
		} else if (motion === "^") {
			offset = firstNonBlank(text);
		} else if (motion === "$") {
			if (i > 0) line = Math.min(line + 1, texts.length - 1);
			offset = Math.max(texts[line].length - 1, 0);
			inclusive = true;
		} else if (motion === "gg" || motion === "G") {
			// A count picks the line number, like 5G.
			line = count > 1 ? Math.min(count, texts.length) - 1 : motion === "gg" ? 0 : texts.length - 1;
			offset = firstNonBlank(texts[line]);
			linewise = true;
			break;
		} else if (motion === "w" || motion === "W") {
			const bigWord = motion === "W";
			const startClass = charClass(text[offset], bigWord);
			while (offset < text.length && startClass !== 0 && charClass(text[offset], bigWord) === startClass) offset++;
			while (offset < text.length && charClass(text[offset], bigWord) === 0) offset++;
			if (offset >= text.length && line < texts.length - 1 && !forOperator) {
				line++;
				offset = firstNonBlank(texts[line]);
			}
		} else if (motion === "e" || motion === "E") {
			const bigWord = motion === "E";
			offset++;
			while (true) {
				const lineText = texts[line];
				while (offset < lineText.length && charClass(lineText[offset], bigWord) === 0) offset++;
				if (offset < lineText.length || line >= texts.length - 1) break;
				line++;
				offset = 0;
			}
			const endClass = charClass(texts[line][offset], bigWord);
			while (offset + 1 < texts[line].length && charClass(texts[line][offset + 1], bigWord) === endClass) offset++;
			offset = Math.min(offset, Math.max(texts[line].length - 1, 0));
			inclusive = true;
		} else if (motion === "b" || motion === "B") {
			const bigWord = motion === "B";
			offset--;
			while (true) {
				while (offset >= 0 && charClass(texts[line][offset], bigWord) === 0) offset--;
				if (offset >= 0 || line === 0) break;
				line--;
				offset = texts[line].length - 1;
			}
			offset = Math.max(offset, 0);
			const startClass = charClass(texts[line][offset], bigWord);
			while (offset > 0 && charClass(texts[line][offset - 1], bigWord) === startClass) offset--;
		} else if (FIND_MOTIONS.includes(motion) || motion === ";" || motion === ",") {
			if (!find) return null;
			let findMotion = motion === ";" || motion === "," ? find.motion : motion;
			// The comma repeats the last find in the other direction.
			if (motion === ",") findMotion = { f: "F", F: "f", t: "T", T: "t" }[findMotion] ?? findMotion;
			const forward = findMotion === "f" || findMotion === "t";
			// Repeating t would find the character right next to the cursor again, so it skips one.
			const skip = (findMotion === "t" || findMotion === "T") && (motion === ";" || motion === ",") ? 1 : 0;
			const index = forward ? text.indexOf(find.char, offset + 1 + skip) : text.lastIndexOf(find.char, offset - 1 - skip);
			if (index === -1) return null;
			offset = findMotion === "t" ? index - 1 : findMotion === "T" ? index + 1 : index;
			inclusive = forward;
		}
	}

	return { line, offset, inclusive, linewise };
}

/** Finds the start and exclusive end of a text object like `iw` or `a"` around `offset` in a single line. */
function findTextObject(around: "i" | "a", object: string, text: string, offset: number): { start: number; end: number } | null {
	if (object === "w" || object === "W") {
		const bigWord = object === "W";
		const objectClass = charClass(text[offset], bigWord);
		let start = offset;
		let end = offset;
		while (start > 0 && charClass(text[start - 1], bigWord) === objectClass) start--;
		while (end < text.length && charClass(text[end], bigWord) === objectClass) end++;
		if (around === "a") {
			if (objectClass === 0) {
				const wordClass = charClass(text[end], bigWord);
				while (end < text.length && charClass(text[end], bigWord) === wordClass) end++;
			} else if (end < text.length && charClass(text[end], bigWord) === 0) {
				while (end < text.length && charClass(text[end], bigWord) === 0) end++;
			} else {
				while (start > 0 && charClass(text[start - 1], bigWord) === 0) start--;
			}
		}
		return { start, end };
	}

	if (object === '"' || object === "'" || object === "`") {
		const quotes: number[] = [];
		for (let i = 0; i < text.length; i++) if (text[i] === object) quotes.push(i);
		for (let i = 0; i + 1 < quotes.length; i += 2) {
			// Like vim, a cursor before the first pair uses that pair.
			if (offset <= quotes[i + 1]) {
				if (around === "i") return { start: quotes[i] + 1, end: quotes[i + 1] };
				let end = quotes[i + 1] + 1;
				while (end < text.length && /\s/.test(text[end])) end++;
				return { start: quotes[i], end };
			}
		}
		return null;
	}

	const [open, close] = BRACKETS[object];
	let start = -1;
	for (let i = text[offset] === close ? offset - 1 : offset, depth = 0; i >= 0; i--) {
		if (text[i] === close) depth++;
		if (text[i] === open && depth-- === 0) {
			start = i;
			break;
		}
	}
	if (start === -1) return null;

	let end = -1;
	for (let i = start + 1, depth = 0; i < text.length; i++) {
		if (text[i] === open) depth++;
		if (text[i] === close && depth-- === 0) {
			end = i;
			break;
		}
	}
	if (end === -1) return null;

	return around === "i" ? { start: start + 1, end } : { start, end: end + 1 };
}

/**
 * Builds a regex from a vim search pattern. Like vim's `smartcase`, a pattern without capitals ignores case.
 * Returns null for a pattern JavaScript can not parse.
 */
function searchRegex(pattern: string): RegExp | null {
	try {
		// Vim's word boundaries \< and \> are \b in JavaScript.
		return new RegExp(pattern.replace(/\\[<>]/g, "\\b"), /[A-Z]/.test(pattern) ? "g" : "gi");
	} catch {
		return null;
	}
}

/**
 * Moves the cursor to the `count`th match of `pattern` after the cursor, or before it when `backward`, and wraps around the document.
 * Returns the message vim shows for the search.
 */
function $search(pattern: string, backward: boolean, count: number): { text: string; error: boolean } {
	const regex = searchRegex(pattern);
	if (!regex) return { text: `E383: Invalid search string: ${pattern}`, error: true };

	const selection = $getSelection();
	if (!$isRangeSelection(selection)) return { text: "", error: false };
	const lines = $getLines();
	const line = $getLineIndex(lines, selection.focus.getNode());
	if (line === -1) return { text: "", error: false };

	const matches: Position[] = [];
	lines.forEach((node, index) => {
		for (const match of node.getTextContent().matchAll(regex)) matches.push({ line: index, offset: match.index ?? 0 });
	});
	if (matches.length === 0) return { text: `E486: Pattern not found: ${pattern}`, error: true };

	let position: Position = { line, offset: $getOffset(lines[line], selection.focus) };
	let wrapped = false;
	for (let i = 0; i < count; i++) {
		const after = matches.filter((match) => match.line > position.line || (match.line === position.line && match.offset > position.offset));
		const before = matches.filter((match) => match.line < position.line || (match.line === position.line && match.offset < position.offset));
		const next = backward ? before[before.length - 1] : after[0];
		wrapped ||= !next;
		position = next ?? (backward ? matches[matches.length - 1] : matches[0]);
	}

	$setPoint(selection.anchor, lines[position.line], position.offset);
	$setPoint(selection.focus, lines[position.line], position.offset);
	if (wrapped) return { text: backward ? "search hit TOP, continuing at BOTTOM" : "search hit BOTTOM, continuing at TOP", error: true };
	return { text: (backward ? "?" : "/") + pattern, error: false };
}

/**
 * Adds vim style modal editing. Starts in normal mode and renders the current mode as a small label.
 * Lines are the editor's blocks, so `j` and `k` move by paragraph or list item, not by wrapped line.
 */
export default function VimPlugin({ className, onSave }: { className?: string; onSave?: () => void }) {
	const [editor] = useLexicalComposerContext();
	const [mode, setMode] = useState<Mode>("normal");
	const [commandLine, setCommandLine] = useState<{ type: string; value: string } | null>(null);
	const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
	const lastSearch = useRef<{ pattern: string; backward: boolean } | null>(null);
	const history = useRef<{ ":": string[]; "/": string[] }>({ ":": [], "/": [] });
	const historyIndex = useRef(0);
	// The editor loses focus to the command line input, so the cursor and visual range are saved when it opens.
	const commandCursor = useRef({ key: "", offset: 0 });
	const visualLines = useRef([0, 0]);
	const pending = useRef({ count: "", operator: "", operatorCount: 1, prefix: "" });
	const register = useRef({ text: "", linewise: false });
	const lastFind = useRef<{ motion: string; char: string } | null>(null);
	// Like vim, j and k return to the column the cursor came from, even after passing a shorter line.
	const column = useRef<number | null>(null);
	// Visual mode keeps its own anchor and cursor, because the Lexical selection also covers the character under the cursor.
	const visual = useRef({ anchor: { key: "", offset: 0 }, cursor: { key: "", offset: 0 } });

	useEffect(() => {
		return editor.registerCommand(
			KEY_DOWN_COMMAND,
			(event: KeyboardEvent) => {
				if (mode === "insert") {
					if (event.key !== "Escape") return false;
					event.preventDefault();
					setMode("normal");
					editor.update(
						() => {
							const selection = $getSelection();
							if (!$isRangeSelection(selection)) return;
							const line = $getLines()[$getLineIndex($getLines(), selection.focus.getNode())];
							if (!line) return;
							const offset = Math.max($getOffset(line, selection.focus) - 1, 0);
							$setPoint(selection.anchor, line, offset);
							$setPoint(selection.focus, line, offset);
						},
						{ discrete: true }
					);
					return true;
				}

				// Leave browser and app shortcuts like copy and save alone. Ctrl+r is vim's redo.
				if ((event.ctrlKey || event.metaKey || event.altKey) && !(event.ctrlKey && event.key === "r")) return false;
				if (event.isComposing) return false;
				if (event.key.length > 1 && !["Escape", "Backspace", "Enter"].includes(event.key)) return false;

				event.preventDefault();
				setMessage(null);
				const key = { " ": "l", Backspace: "h", Enter: "j" }[event.key] ?? event.key;
				const { operator, operatorCount, prefix } = pending.current;
				const isVisual = mode === "visual" || mode === "visual line";

				if (key === "Escape") {
					pending.current = { count: "", operator: "", operatorCount: 1, prefix: "" };
					if (!isVisual) return true;
					setMode("normal");
					editor.update(
						() => {
							const selection = $getSelection();
							const line = $getLines().find((line) => line.getKey() === visual.current.cursor.key);
							if (!$isRangeSelection(selection) || !line) return;
							$setPoint(selection.anchor, line, visual.current.cursor.offset);
							$setPoint(selection.focus, line, visual.current.cursor.offset);
						},
						{ discrete: true }
					);
					return true;
				}

				if (!prefix && !operator && (key === ":" || (mode === "normal" && (key === "/" || key === "?")))) {
					pending.current = { count: "", operator: "", operatorCount: 1, prefix: "" };
					editor.update(
						() => {
							const selection = $getSelection();
							if (!$isRangeSelection(selection)) return;
							const lines = $getLines();
							const line = isVisual ? lines.find((line) => line.getKey() === visual.current.cursor.key) : lines[$getLineIndex(lines, selection.focus.getNode())];
							if (!line) return;
							const offset = isVisual ? visual.current.cursor.offset : $getOffset(line, selection.focus);
							commandCursor.current = { key: line.getKey(), offset };
							if (isVisual) {
								const anchorLine = lines.findIndex((line) => line.getKey() === visual.current.anchor.key);
								visualLines.current = [Math.min(anchorLine, lines.indexOf(line)), Math.max(anchorLine, lines.indexOf(line))];
								$setPoint(selection.anchor, line, offset);
								$setPoint(selection.focus, line, offset);
							}
						},
						{ discrete: true }
					);
					if (isVisual) setMode("normal");
					historyIndex.current = history.current[key === ":" ? ":" : "/"].length;
					setCommandLine({ type: key, value: isVisual ? "'<,'>" : "" });
					return true;
				}

				if (!prefix && (/^[1-9]$/.test(key) || (key === "0" && pending.current.count))) {
					pending.current.count += key;
					return true;
				}

				const startsPrefix =
					!prefix &&
					(key === "g" ||
						FIND_MOTIONS.includes(key) ||
						(key === "r" && !event.ctrlKey && !operator && !isVisual) ||
						((key === "i" || key === "a") && (operator || isVisual)));
				if (startsPrefix) {
					pending.current.prefix = prefix + key;
					return true;
				}

				const count = Number(pending.current.count || 1) * operatorCount;
				pending.current = { count: "", operator: "", operatorCount: 1, prefix: "" };

				if (!operator && !isVisual && !prefix && (key === "u" || (key === "r" && event.ctrlKey))) {
					for (let i = 0; i < count; i++) editor.dispatchCommand(key === "u" ? UNDO_COMMAND : REDO_COMMAND, undefined);
					return true;
				}

				if (!operator && !isVisual && (key === ">" || key === "<")) {
					pending.current = { count: String(count), operator: key, operatorCount: 1, prefix: "" };
					return true;
				}
				if (operator === ">" || operator === "<") {
					if (key !== operator) return true;
					for (let i = 0; i < count; i++) editor.dispatchCommand(key === ">" ? INDENT_CONTENT_COMMAND : OUTDENT_CONTENT_COMMAND, undefined);
					return true;
				}

				editor.update(
					() => {
						const selection = $getSelection();
						if (!$isRangeSelection(selection)) return;

						const lines = $getLines();
						const texts = lines.map((line) => line.getTextContent());
						const lineOf = (key: string) => lines.findIndex((line) => line.getKey() === key);
						const focusNode = selection.focus.getNode();
						const focusLine = $getLineIndex(lines, focusNode);
						if (focusLine === -1) return;

						const cursor: Position = isVisual
							? { line: lineOf(visual.current.cursor.key), offset: visual.current.cursor.offset }
							: { line: focusLine, offset: $getOffset(lines[focusLine], selection.focus) };
						if (cursor.line === -1) return;

						const moveCursor = (position: Position, allowEnd = false) => {
							// Read the text again, because an operator may have just changed it.
							const length = lines[position.line].getTextContent().length;
							const maxOffset = allowEnd ? length : Math.max(length - 1, 0);
							const offset = Math.min(position.offset, maxOffset);
							$setPoint(selection.anchor, lines[position.line], offset);
							$setPoint(selection.focus, lines[position.line], offset);
						};

						const selectRange = (start: Position, end: Position) => {
							$setPoint(selection.anchor, lines[start.line], start.offset);
							$setPoint(selection.focus, lines[end.line], end.offset);
						};

						// Changes case line by line, because replacing text across lines would merge them.
						const changeCase = (start: Position, end: Position, change: (text: string) => string) => {
							for (let line = start.line; line <= end.line; line++) {
								selectRange({ line, offset: line === start.line ? start.offset : 0 }, { line, offset: line === end.line ? end.offset : texts[line].length });
								selection.insertText(change(selection.getTextContent()));
							}
							moveCursor(start);
						};
						const toggleCase = (text: string) => [...text].map((char) => (char === char.toUpperCase() ? char.toLowerCase() : char.toUpperCase())).join("");

						// Applies an operator from `start` up to the exclusive `end`. Linewise ranges cover whole lines.
						const runOperator = (op: string, start: Position, end: Position, linewise: boolean) => {
							if (op === "gu" || op === "gU") {
								const change = (text: string) => (op === "gu" ? text.toLowerCase() : text.toUpperCase());
								if (linewise) changeCase({ line: start.line, offset: 0 }, { line: end.line, offset: texts[end.line].length }, change);
								else changeCase(start, end, change);
								return;
							}

							if (linewise) {
								const removed = lines.slice(start.line, end.line + 1);
								register.current = { text: removed.map((line) => line.getTextContent()).join("\n"), linewise: true };
								if (op === "y") {
									moveCursor({ line: start.line, offset: start.line === cursor.line ? cursor.offset : 0 });
								} else if (op === "c") {
									removed.slice(1).forEach((line) => line.remove());
									removed[0].clear().selectStart();
									setMode("insert");
								} else {
									const next = lines[end.line + 1] ?? lines[start.line - 1];
									if (next) {
										const nextText = next.getTextContent();
										removed.forEach((line) => line.remove());
										$setPoint(selection.anchor, next, firstNonBlank(nextText));
										$setPoint(selection.focus, next, firstNonBlank(nextText));
									} else {
										removed.slice(1).forEach((line) => line.remove());
										removed[0].clear().selectStart();
									}
								}
								return;
							}

							selectRange(start, end);
							register.current = { text: selection.getTextContent(), linewise: false };
							if (op === "y") {
								moveCursor(start);
							} else {
								selection.removeText();
								if (op === "c") setMode("insert");
								else moveCursor(start);
							}
						};

						const findChar = FIND_MOTIONS.includes(prefix.slice(-1)) ? prefix.slice(-1) : "";
						if (findChar) lastFind.current = { motion: findChar, char: key };
						const motion = findChar || (prefix === "g" ? "g" + key : prefix ? "" : key);
						const textObject = (prefix.endsWith("i") || prefix.endsWith("a")) && TEXT_OBJECTS.includes(key) ? prefix.slice(-1) : "";

						const vertical = motion === "j" || motion === "k";
						const from = vertical ? { line: cursor.line, offset: column.current ?? cursor.offset } : cursor;
						column.current = vertical ? from.offset : motion === "$" ? Infinity : null;

						if (isVisual) {
							let anchor: Position = { line: lineOf(visual.current.anchor.key), offset: visual.current.anchor.offset };
							let head = cursor;

							if (textObject && key === "p") {
								head = { line: cursor.line, offset: Math.max(texts[cursor.line].length - 1, 0) };
								anchor = { line: cursor.line, offset: 0 };
							} else if (textObject) {
								const range = findTextObject(textObject as "i" | "a", key, texts[cursor.line], cursor.offset);
								if (range && range.end > range.start) {
									anchor = { line: cursor.line, offset: range.start };
									head = { line: cursor.line, offset: range.end - 1 };
								}
							} else if (MOTIONS.includes(motion)) {
								const target = resolveMotion(motion, texts, from, count, lastFind.current, false);
								if (target) head = { line: target.line, offset: Math.min(target.offset, Math.max(texts[target.line].length - 1, 0)) };
							} else if (key === "o") {
								[anchor, head] = [head, anchor];
							} else if (key === "v" || key === "V") {
								const nextMode = key === "v" ? "visual" : "visual line";
								if (mode === nextMode) {
									moveCursor(head);
									setMode("normal");
									return;
								}
								setMode(nextMode);
							} else if (["d", "x", "c", "y", "s", "~", "u", "U", "D", "X", "Y", "C", "S", "J"].includes(key)) {
								const [start, end] = anchor.line < head.line || (anchor.line === head.line && anchor.offset <= head.offset) ? [anchor, head] : [head, anchor];
								const linewise = mode === "visual line" || ["D", "X", "Y", "C", "S"].includes(key);
								const op = { x: "d", s: "c", u: "gu", U: "gU", D: "d", X: "d", Y: "y", C: "c", S: "c" }[key] ?? key;

								if (key === "~") {
									if (linewise) changeCase({ line: start.line, offset: 0 }, { line: end.line, offset: texts[end.line].length }, toggleCase);
									else changeCase(start, { line: end.line, offset: end.offset + 1 }, toggleCase);
								} else if (key === "J") {
									for (let line = end.line; line > start.line; line--) {
										selectRange({ line: line - 1, offset: texts[line - 1].length }, { line, offset: firstNonBlank(texts[line]) });
										selection.insertText(texts[line - 1].endsWith(" ") ? "" : " ");
									}
								} else {
									runOperator(op, linewise ? { line: start.line, offset: 0 } : start, linewise ? end : { line: end.line, offset: end.offset + 1 }, linewise);
								}
								if (op !== "c") setMode("normal");
								return;
							} else {
								return;
							}

							visual.current = {
								anchor: { key: lines[anchor.line].getKey(), offset: anchor.offset },
								cursor: { key: lines[head.line].getKey(), offset: head.offset }
							};
							const visualMode = key === "v" ? "visual" : key === "V" ? "visual line" : mode;
							const forward = anchor.line < head.line || (anchor.line === head.line && anchor.offset <= head.offset);
							if (visualMode === "visual line") {
								selectRange(
									{ line: anchor.line, offset: forward ? 0 : texts[anchor.line].length },
									{ line: head.line, offset: forward ? texts[head.line].length : 0 }
								);
							} else {
								selectRange(
									{ line: anchor.line, offset: forward ? anchor.offset : Math.min(anchor.offset + 1, texts[anchor.line].length) },
									{ line: head.line, offset: forward ? Math.min(head.offset + 1, texts[head.line].length) : head.offset }
								);
							}
							return;
						}

						if (operator) {
							// A doubled operator like dd or cc works on whole lines, and a count adds the lines below.
							if (key === operator || (operator === "gu" && key === "u") || (operator === "gU" && key === "U")) {
								runOperator(operator, { line: cursor.line, offset: 0 }, { line: Math.min(cursor.line + count - 1, lines.length - 1), offset: 0 }, true);
								return;
							}

							if (textObject && key === "p") {
								runOperator(operator, { line: cursor.line, offset: 0 }, { line: cursor.line, offset: 0 }, true);
								return;
							}

							if (textObject) {
								const range = findTextObject(textObject as "i" | "a", key, texts[cursor.line], cursor.offset);
								if (range) runOperator(operator, { line: cursor.line, offset: range.start }, { line: cursor.line, offset: range.end }, false);
								return;
							}

							if (!MOTIONS.includes(motion)) return;

							// Like vim, cw on a word changes to the end of the word and leaves the space after it.
							const wordMotion =
								operator === "c" && (motion === "w" || motion === "W") && /\S/.test(texts[cursor.line][cursor.offset] ?? "")
									? motion === "w"
										? "e"
										: "E"
									: motion;
							const target = resolveMotion(wordMotion, texts, cursor, count, lastFind.current, true);
							if (!target) return;

							if (target.linewise) {
								runOperator(operator, { line: Math.min(cursor.line, target.line), offset: 0 }, { line: Math.max(cursor.line, target.line), offset: 0 }, true);
								return;
							}

							const backward = target.line < cursor.line || (target.line === cursor.line && target.offset < cursor.offset);
							if (backward) runOperator(operator, target, cursor, false);
							else runOperator(operator, cursor, { line: target.line, offset: target.offset + (target.inclusive ? 1 : 0) }, false);
							return;
						}

						if (prefix === "r") {
							const text = texts[cursor.line];
							if (cursor.offset + count > text.length) return;
							selectRange(cursor, { line: cursor.line, offset: cursor.offset + count });
							selection.insertText(key.repeat(count));
							moveCursor({ line: cursor.line, offset: cursor.offset + count - 1 });
							return;
						}

						if (MOTIONS.includes(motion)) {
							const target = resolveMotion(motion, texts, from, count, lastFind.current, false);
							if (target) moveCursor(target);
						} else if (key === "n" || key === "N" || key === "*" || key === "#") {
							if (key === "*" || key === "#") {
								const range = findTextObject("i", "w", texts[cursor.line], cursor.offset);
								const word = range ? texts[cursor.line].slice(range.start, range.end) : "";
								if (!/\S/.test(word)) return;
								const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
								// Like vim, only whole words match, which only works for word characters.
								lastSearch.current = { pattern: /\w/.test(word) ? `\\<${escaped}\\>` : escaped, backward: key === "#" };
							}
							if (!lastSearch.current) {
								setMessage({ text: "E35: No previous regular expression", error: true });
								return;
							}
							setMessage($search(lastSearch.current.pattern, lastSearch.current.backward !== (key === "N"), count));
						} else if (["d", "y", "c"].includes(key) || motion === "gu" || motion === "gU") {
							pending.current = { count: "", operator: motion, operatorCount: count, prefix: "" };
						} else if (["x", "X", "s", "D", "C", "S", "Y"].includes(key)) {
							const text = texts[cursor.line];
							if (key === "S" || key === "Y") {
								runOperator(
									key === "S" ? "c" : "y",
									{ line: cursor.line, offset: 0 },
									{ line: Math.min(cursor.line + count - 1, lines.length - 1), offset: 0 },
									true
								);
							} else if (key === "X") {
								runOperator("d", { line: cursor.line, offset: Math.max(cursor.offset - count, 0) }, cursor, false);
							} else if (key === "D" || key === "C") {
								runOperator(key === "D" ? "d" : "c", cursor, { line: cursor.line, offset: text.length }, false);
							} else if (text.length > 0 || key === "s") {
								runOperator(key === "x" ? "d" : "c", cursor, { line: cursor.line, offset: Math.min(cursor.offset + count, text.length) }, false);
							}
						} else if (key === "~") {
							const end = Math.min(cursor.offset + count, texts[cursor.line].length);
							changeCase(cursor, { line: cursor.line, offset: end }, toggleCase);
							moveCursor({ line: cursor.line, offset: end });
						} else if (key === "J") {
							// Like vim, J joins two lines and a count of 3 joins three.
							for (let i = 0; i < Math.max(count - 1, 1); i++) {
								const current = $getLines()[cursor.line];
								const next = $getLines()[cursor.line + 1];
								if (!next) break;
								const currentText = current.getTextContent();
								$setPoint(selection.anchor, current, currentText.length);
								$setPoint(selection.focus, next, firstNonBlank(next.getTextContent()));
								selection.insertText(currentText.length === 0 || currentText.endsWith(" ") ? "" : " ");
							}
						} else if (key === "p" || key === "P") {
							if (register.current.linewise) {
								if (key === "p") {
									moveCursor({ line: cursor.line, offset: texts[cursor.line].length }, true);
									selection.insertParagraph();
								} else {
									const above = $copyNode(lines[cursor.line]);
									lines[cursor.line].insertBefore(above);
									above.select();
								}
								// Each yanked line becomes its own block, where insertRawText would join them with line breaks.
								register.current.text.split("\n").forEach((text, index) => {
									if (index > 0) selection.insertParagraph();
									selection.insertText(text);
								});
								const pasted = $getLines()[key === "p" ? cursor.line + 1 : cursor.line];
								pasted.select(0, 0);
								const pastedSelection = $getSelection();
								if ($isRangeSelection(pastedSelection)) {
									$setPoint(pastedSelection.anchor, pasted, firstNonBlank(pasted.getTextContent()));
									$setPoint(pastedSelection.focus, pasted, firstNonBlank(pasted.getTextContent()));
								}
							} else {
								if (key === "p") moveCursor({ line: cursor.line, offset: Math.min(cursor.offset + 1, texts[cursor.line].length) }, true);
								selection.insertRawText(register.current.text);
								// Like vim, the cursor ends on the last pasted character.
								const pastedLines = $getLines();
								const pasted = pastedLines[$getLineIndex(pastedLines, selection.focus.getNode())];
								if (pasted) {
									const offset = Math.max($getOffset(pasted, selection.focus) - 1, 0);
									$setPoint(selection.anchor, pasted, offset);
									$setPoint(selection.focus, pasted, offset);
								}
							}
						} else if (key === "i" || key === "a" || key === "I" || key === "A") {
							const text = texts[cursor.line];
							const offset = { i: cursor.offset, a: Math.min(cursor.offset + 1, text.length), I: firstNonBlank(text), A: text.length }[key];
							moveCursor({ line: cursor.line, offset }, true);
							setMode("insert");
						} else if (key === "o" || key === "O") {
							if (key === "o") {
								moveCursor({ line: cursor.line, offset: texts[cursor.line].length }, true);
								selection.insertParagraph();
							} else {
								// A copy keeps the line type, so O in a list adds a list item above.
								const above = $copyNode(lines[cursor.line]);
								lines[cursor.line].insertBefore(above);
								above.select();
							}
							setMode("insert");
						} else if (key === "v" || key === "V") {
							visual.current = {
								anchor: { key: lines[cursor.line].getKey(), offset: cursor.offset },
								cursor: { key: lines[cursor.line].getKey(), offset: cursor.offset }
							};
							if (key === "V") selectRange({ line: cursor.line, offset: 0 }, { line: cursor.line, offset: texts[cursor.line].length });
							else selectRange(cursor, { line: cursor.line, offset: Math.min(cursor.offset + 1, texts[cursor.line].length) });
							setMode(key === "v" ? "visual" : "visual line");
						}
					},
					{ discrete: true }
				);
				return true;
			},
			COMMAND_PRIORITY_CRITICAL
		);
	}, [editor, mode]);

	// Restores the cursor saved when the command line opened, which also gives back a selection if the editor lost it.
	const $restoreCursor = () => {
		const lines = $getLines();
		const line = Math.max(
			lines.findIndex((line) => line.getKey() === commandCursor.current.key),
			0
		);
		const selection = lines[line].select(0, 0);
		$setPoint(selection.anchor, lines[line], commandCursor.current.offset);
		$setPoint(selection.focus, lines[line], commandCursor.current.offset);
		return { lines, line, selection };
	};

	const closeCommandLine = () => {
		setCommandLine(null);
		editor.update($restoreCursor, { discrete: true });
		editor.focus();
	};

	/** Runs a command line entry. Search uses `/` and `?`, and `:` supports a subset of vim's ex commands. */
	const runCommand = (type: string, value: string) => {
		if (!value) return closeCommandLine();
		const commands = history.current[type === ":" ? ":" : "/"];
		if (commands[commands.length - 1] !== value) commands.push(value);

		if (type !== ":") {
			lastSearch.current = { pattern: value, backward: type === "?" };
			setCommandLine(null);
			editor.update(
				() => {
					$restoreCursor();
					setMessage($search(value, type === "?", 1));
				},
				{ discrete: true }
			);
			editor.focus();
			return;
		}

		const command = value.trim();
		if (/^(q|quit|wq|x|xit)!?$/.test(command)) {
			// Leaving the editor saves the note, and :q can not throw changes away.
			setCommandLine(null);
			onSave?.();
			(editor.getRootElement()?.ownerDocument.activeElement as HTMLElement | null)?.blur();
			return;
		}
		if (/^(w|write)!?$/.test(command)) {
			onSave?.();
			setMessage({ text: "Saved", error: false });
			return closeCommandLine();
		}
		if (/^(u|undo|red|redo)$/.test(command)) {
			closeCommandLine();
			editor.dispatchCommand(command.startsWith("r") ? REDO_COMMAND : UNDO_COMMAND, undefined);
			return;
		}
		if (/^noh(lsearch)?$/.test(command)) return closeCommandLine();

		setCommandLine(null);
		editor.update(
			() => {
				const { lines, line: cursorLine, selection } = $restoreCursor();
				const texts = lines.map((line) => line.getTextContent());

				// A range is %, the visual selection, or one or two of: a line number, . for the cursor line, $ for the last line.
				const [, range, from, to, name] = /^(%|'<,'>|([.$]|\d+)(?:,([.$]|\d+))?)?\s*(.*)$/.exec(command) ?? [];
				const address = (part: string) => (part === "." ? cursorLine : part === "$" ? lines.length - 1 : Number(part) - 1);
				let [start, end] = [cursorLine, cursorLine];
				if (range === "%") [start, end] = [0, lines.length - 1];
				else if (range === "'<,'>") [start, end] = visualLines.current;
				else if (from) [start, end] = [address(from), address(to ?? from)];
				[start, end] = [Math.min(start, end), Math.max(start, end)].map((line) => Math.min(Math.max(line, 0), lines.length - 1));

				const moveTo = (line: number) => {
					const offset = firstNonBlank(lines[line].getTextContent());
					$setPoint(selection.anchor, lines[line], offset);
					$setPoint(selection.focus, lines[line], offset);
				};

				if (name === "") {
					moveTo(end);
					return;
				}

				if (/^(d|delete|y|yank)$/.test(name)) {
					const removed = lines.slice(start, end + 1);
					register.current = { text: removed.map((line) => line.getTextContent()).join("\n"), linewise: true };
					if (name.startsWith("y")) {
						if (removed.length > 2) setMessage({ text: `${removed.length} lines yanked`, error: false });
						return;
					}
					const next = lines[end + 1] ?? lines[start - 1];
					if (next) {
						removed.forEach((line) => line.remove());
						next.select(0, 0);
						const nextSelection = $getSelection();
						if ($isRangeSelection(nextSelection)) {
							$setPoint(nextSelection.anchor, next, firstNonBlank(next.getTextContent()));
							$setPoint(nextSelection.focus, next, firstNonBlank(next.getTextContent()));
						}
					} else {
						removed.slice(1).forEach((line) => line.remove());
						removed[0].clear().selectStart();
					}
					if (removed.length > 2) setMessage({ text: `${removed.length} fewer lines`, error: false });
					return;
				}

				const substitute = /^s(?:ubstitute)?([^\w\s])(.*)$/.exec(name);
				if (!substitute) {
					setMessage({ text: `E492: Not an editor command: ${command}`, error: true });
					return;
				}

				// Splits s/pattern/replacement/flags on the delimiter, where \/ is a literal delimiter.
				const [, delimiter, rest] = substitute;
				const parts = [""];
				for (let i = 0; i < rest.length; i++) {
					if (rest[i] === "\\" && rest[i + 1] === delimiter) {
						parts[parts.length - 1] += delimiter;
						i++;
					} else if (rest[i] === delimiter) {
						parts.push("");
					} else {
						parts[parts.length - 1] += rest[i];
					}
				}
				const [givenPattern, replacement = "", flags = ""] = parts;
				// Like vim, an empty pattern reuses the last search.
				const pattern = givenPattern || lastSearch.current?.pattern || "";
				const smartRegex = pattern ? searchRegex(pattern) : null;
				if (!smartRegex) {
					setMessage({ text: pattern ? `E383: Invalid search string: ${pattern}` : "E35: No previous regular expression", error: true });
					return;
				}
				const regex = new RegExp(smartRegex.source, flags.includes("I") ? "g" : flags.includes("i") ? "gi" : smartRegex.flags);
				lastSearch.current = { pattern, backward: false };

				let substitutions = 0;
				let changedLines = 0;
				let lastChangedLine = cursorLine;
				for (let line = start; line <= end; line++) {
					const matches = [...texts[line].matchAll(regex)];
					const replaced = flags.includes("g") ? matches : matches.slice(0, 1);
					if (replaced.length === 0) continue;
					substitutions += replaced.length;
					changedLines++;
					lastChangedLine = line;
					// Replacing from the end keeps the offsets of earlier matches valid, and replacing only the match keeps the formatting around it.
					for (const match of replaced.reverse()) {
						$setPoint(selection.anchor, lines[line], match.index ?? 0);
						$setPoint(selection.focus, lines[line], (match.index ?? 0) + match[0].length);
						// Vim uses & for the whole match and \1 for a group, and a backslash escapes the next character.
						selection.insertText(
							replacement.replace(/\\(\d)|\\(.)|&/g, (_token, group, escaped) => (group !== undefined ? (match[Number(group)] ?? "") : (escaped ?? match[0])))
						);
					}
				}

				if (substitutions === 0) {
					setMessage({ text: `E486: Pattern not found: ${pattern}`, error: true });
					return;
				}
				moveTo(lastChangedLine);
				if (substitutions > 1) {
					setMessage({ text: `${substitutions} substitutions on ${changedLines} ${changedLines === 1 ? "line" : "lines"}`, error: false });
				}
			},
			{ discrete: true }
		);
		editor.focus();
	};

	if (commandLine) {
		return (
			<label className={cn("text-foreground flex items-center font-mono", className)}>
				{commandLine.type}
				<input
					autoFocus
					value={commandLine.value}
					spellCheck={false}
					onChange={(event) => setCommandLine({ type: commandLine.type, value: event.target.value })}
					onBlur={() => setCommandLine(null)}
					onKeyDown={(event) => {
						const commands = history.current[commandLine.type === ":" ? ":" : "/"];
						if (event.key === "Enter") {
							event.preventDefault();
							runCommand(commandLine.type, commandLine.value);
						} else if (event.key === "Escape" || (event.key === "Backspace" && commandLine.value === "")) {
							event.preventDefault();
							closeCommandLine();
						} else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
							event.preventDefault();
							historyIndex.current = Math.min(Math.max(historyIndex.current + (event.key === "ArrowUp" ? -1 : 1), 0), commands.length);
							setCommandLine({ type: commandLine.type, value: commands[historyIndex.current] ?? "" });
						}
					}}
					className="min-w-0 flex-1 bg-transparent outline-none"
				/>
			</label>
		);
	}

	if (message) return <div className={cn("font-mono", message.error && "text-destructive", className)}>{message.text}</div>;

	return <div className={cn("font-mono uppercase", className)}>-- {mode} --</div>;
}
