// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { $isListItemNode, $isListNode } from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $dfs, mergeRegister } from "@lexical/utils";
import { $getNodeByKey } from "lexical";
import { useEffect, useRef, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";

interface CheckboxPosition {
	key: string;
	checked: boolean;
	top: number;
	left: number;
	height: number;
}

/**
 * Renders a checkbox in front of every check list item. Lexical renders the list items itself and removes
 * any other elements added inside them, so the checkboxes are placed over the text from outside.
 * Render it next to the ContentEditable, inside the element that positions both.
 */
export default function CheckboxesPlugin() {
	const [editor] = useLexicalComposerContext();
	const containerRef = useRef<HTMLDivElement>(null);
	const [checkboxes, setCheckboxes] = useState<CheckboxPosition[]>([]);
	const [editable, setEditable] = useState(editor.isEditable());

	useEffect(() => {
		const updateCheckboxes = () => {
			if (!containerRef.current) return;

			const containerRect = containerRef.current.getBoundingClientRect();
			const nextCheckboxes: CheckboxPosition[] = [];

			editor.getEditorState().read(() => {
				for (const { node } of $dfs()) {
					const parent = node.getParent();
					// A list item that only wraps a nested list has no checkbox of its own.
					if (!$isListItemNode(node) || !$isListNode(parent) || parent.getListType() !== "check" || $isListNode(node.getFirstChild())) continue;

					const element = editor.getElementByKey(node.getKey());
					if (!element) continue;

					const rect = element.getBoundingClientRect();
					nextCheckboxes.push({
						key: node.getKey(),
						checked: node.getChecked() === true,
						top: rect.top - containerRect.top,
						left: rect.left - containerRect.left,
						height: parseFloat(getComputedStyle(element).lineHeight) || rect.height
					});
				}
			});

			setCheckboxes(nextCheckboxes);
		};

		return mergeRegister(
			editor.registerUpdateListener(updateCheckboxes),
			editor.registerEditableListener(setEditable),
			editor.registerRootListener((rootElement) => {
				if (!rootElement) return;

				// Text wrapping and loaded images move the items without an editor update.
				const resizeObserver = new ResizeObserver(updateCheckboxes);
				resizeObserver.observe(rootElement);
				rootElement.addEventListener("scroll", updateCheckboxes);
				return () => {
					resizeObserver.disconnect();
					rootElement.removeEventListener("scroll", updateCheckboxes);
				};
			})
		);
	}, [editor]);

	return (
		// The list items already have the checkbox role, so screen readers should skip these.
		<div ref={containerRef} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
			{checkboxes.map((checkbox) => (
				<div key={checkbox.key} className="pointer-events-auto absolute flex items-center" style={{ top: checkbox.top, left: checkbox.left, height: checkbox.height }}>
					<Checkbox
						checked={checkbox.checked}
						disabled={!editable}
						tabIndex={-1}
						// Keeps the caret in the text instead of moving focus to the checkbox.
						onMouseDown={(event) => event.preventDefault()}
						onCheckedChange={(checked) =>
							editor.update(() => {
								const node = $getNodeByKey(checkbox.key);
								if ($isListItemNode(node)) node.setChecked(checked === true);
							})
						}
						className="disabled:cursor-default disabled:opacity-100"
					/>
				</div>
			))}
		</div>
	);
}
