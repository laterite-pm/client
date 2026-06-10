// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createParagraphNode, $insertNodes, COMMAND_PRIORITY_LOW, PASTE_COMMAND } from "lexical";
import { useEffect } from "react";
import { createImageNode } from "./node";

interface ImagesPluginProps {
	onImageAdded?: (file: File, nodeKey: string) => Promise<void>;
}

export default function ImagesPlugin({ onImageAdded }: ImagesPluginProps) {
	const [editor] = useLexicalComposerContext();

	useEffect(() => {
		return editor.registerCommand(
			PASTE_COMMAND,
			(event) => {
				if (!(event instanceof ClipboardEvent)) return false;
				if (!event.clipboardData) return false;

				const imageFile = Array.from(event.clipboardData.files).find((file) => file.type.startsWith("image/"));
				if (!imageFile) return false;

				event.preventDefault();

				const reader = new FileReader();
				reader.onload = async () => {
					if (typeof reader.result !== "string") return;
					const src = reader.result;

					let nodeKey: string | undefined;
					editor.update(() => {
						const node = createImageNode({ altText: imageFile.name, src });
						nodeKey = node.getKey();

						$insertNodes([node, $createParagraphNode()]);
					});

					if (!onImageAdded || !nodeKey) return;
					await onImageAdded(imageFile, nodeKey);
				};
				reader.readAsDataURL(imageFile);

				return true;
			},
			COMMAND_PRIORITY_LOW
		);
	}, [editor, onImageAdded]);

	return null;
}
