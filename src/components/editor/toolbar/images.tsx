// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Button } from "@/components/ui/button";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $createParagraphNode, $getSelection, $insertNodes, $isRangeSelection } from "lexical";
import { useRef } from "react";
import { createImageNode } from "../plugins/images/node";

interface ToolbarImagesProps {
	onImageAdded?: (file: File, nodeKey: string) => Promise<void>;
}

const ToolbarImages = ({ onImageAdded }: ToolbarImagesProps) => {
	const [editor] = useLexicalComposerContext();
	const inputRef = useRef<HTMLInputElement>(null);

	return (
		<div className="flex items-center gap-0.5 p-1">
			<input
				ref={inputRef}
				type="file"
				accept="image/*"
				className="hidden"
				onChange={(event) => {
					const file = event.target.files?.[0];
					if (!file) return;
					event.target.value = "";

					const reader = new FileReader();
					reader.onload = async () => {
						if (typeof reader.result !== "string") return;
						const src = reader.result;

						let nodeKey: string | undefined;
						editor.update(() => {
							const node = createImageNode({ altText: file.name, src });
							nodeKey = node.getKey();
							$insertNodes([node, $createParagraphNode()]);

							const selection = $getSelection();
							if ($isRangeSelection(selection)) {
								selection.focus.getNode().selectEnd();
							}
						});

						if (!onImageAdded || !nodeKey) return;
						await onImageAdded(file, nodeKey);
					};
					reader.readAsDataURL(file);
				}}
			/>
			<Button
				variant="ghost"
				size="sm"
				onClick={() => {
					inputRef.current?.click();
				}}
				className="px-2"
				icon="image"
				aria-label="Insert Image"
			/>
		</div>
	);
};

export default ToolbarImages;
