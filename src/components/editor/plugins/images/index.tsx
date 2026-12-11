// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { DRAG_DROP_PASTE } from "@lexical/rich-text";
import { mergeRegister } from "@lexical/utils";
import { $createParagraphNode, $getRoot, $insertNodes, COMMAND_PRIORITY_HIGH, COMMAND_PRIORITY_LOW, DRAGOVER_COMMAND, DROP_COMMAND, PASTE_COMMAND } from "lexical";
import { useEffect } from "react";
import { createImageNode } from "./node";

interface ImagesPluginProps {
	onImageAdded?: (file: File, nodeKey: string) => Promise<void>;
}

export default function ImagesPlugin({ onImageAdded }: ImagesPluginProps) {
	const [editor] = useLexicalComposerContext();

	useEffect(() => {
		const createImageNodes = (files: File[]) => {
			const nodes = files.map((file) => createImageNode({ altText: file.name, src: URL.createObjectURL(file) }));
			if (onImageAdded) files.forEach((file, index) => onImageAdded(file, nodes[index].getKey()));

			return nodes;
		};

		// Dropped images go between blocks: before the first block whose middle is below the pointer, or at the end.
		const findBlockBelowPointer = (event: DragEvent) =>
			$getRoot()
				.getChildren()
				.find((block) => {
					const rect = editor.getElementByKey(block.getKey())?.getBoundingClientRect();
					return !!rect && event.clientY < rect.top + rect.height / 2;
				});

		let dropLineElement: HTMLElement | null = null;
		const clearDropLine = () => {
			if (dropLineElement) dropLineElement.style.boxShadow = "";
			dropLineElement = null;
		};

		const onDragLeave = (event: DragEvent) => {
			// Also fires when moving between blocks, the line only goes away when the drag leaves the text.
			if (event.relatedTarget instanceof Node && editor.getRootElement()?.contains(event.relatedTarget)) return;
			clearDropLine();
		};

		return mergeRegister(
			clearDropLine,
			editor.registerRootListener((rootElement, prevRootElement) => {
				prevRootElement?.removeEventListener("dragleave", onDragLeave);
				rootElement?.addEventListener("dragleave", onDragLeave);
			}),
			editor.registerCommand(
				PASTE_COMMAND,
				(event) => {
					if (!(event instanceof ClipboardEvent)) return false;
					if (!event.clipboardData) return false;

					const imageFiles = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
					if (imageFiles.length === 0) return false;

					event.preventDefault();
					$insertNodes(createImageNodes(imageFiles));

					return true;
				},
				COMMAND_PRIORITY_LOW
			),
			// Dispatched for files dropped on the editor outside of the text, like the toolbar.
			editor.registerCommand(
				DRAG_DROP_PASTE,
				(files) => {
					const imageFiles = files.filter((file) => file.type.startsWith("image/"));
					if (imageFiles.length === 0) return false;

					$insertNodes(createImageNodes(imageFiles));

					return true;
				},
				COMMAND_PRIORITY_LOW
			),
			editor.registerCommand(
				DRAGOVER_COMMAND,
				(event) => {
					if (!event.dataTransfer?.types.includes("Files")) return false;

					event.preventDefault();
					event.dataTransfer.dropEffect = "copy";

					clearDropLine();
					const blockBelow = findBlockBelowPointer(event);
					const block = blockBelow ?? $getRoot().getLastChild();
					if (!block) return true;

					dropLineElement = editor.getElementByKey(block.getKey());
					if (dropLineElement) dropLineElement.style.boxShadow = blockBelow ? "0 -2px 0 var(--color-primary)" : "0 2px 0 var(--color-primary)";

					return true;
				},
				COMMAND_PRIORITY_HIGH
			),
			editor.registerCommand(
				DROP_COMMAND,
				(event) => {
					clearDropLine();

					const imageFiles = Array.from(event.dataTransfer?.files ?? []).filter((file) => file.type.startsWith("image/"));
					if (imageFiles.length === 0) return false;

					event.preventDefault();

					const paragraph = $createParagraphNode().append(...createImageNodes(imageFiles));
					const blockBelow = findBlockBelowPointer(event);
					if (blockBelow) blockBelow.insertBefore(paragraph);
					else $getRoot().append(paragraph);
					paragraph.selectEnd();

					return true;
				},
				COMMAND_PRIORITY_HIGH
			)
		);
	}, [editor, onImageAdded]);

	return null;
}
