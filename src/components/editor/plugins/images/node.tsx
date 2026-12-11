// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import {
	$applyNodeReplacement,
	$getNodeByKey,
	type DOMConversionMap,
	type DOMConversionOutput,
	type DOMExportOutput,
	type EditorConfig,
	type LexicalNode,
	type NodeKey,
	type SerializedLexicalNode,
	type Spread,
	DecoratorNode
} from "lexical";
import { ReactNode } from "react";
import { MediaVariant } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { Button } from "@/components/ui/button";
import { useGlobalDialog } from "@/context/dialog";
import { Trash } from "lucide-react";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";

type ImageVariants = Partial<Record<MediaVariant, string>>;

export type SerializedImageNode = Spread<
	{
		altText: string;
		fileId: string | null;
		urls?: ImageVariants;
	},
	SerializedLexicalNode
>;

function convertImageElement(domNode: HTMLElement): DOMConversionOutput | null {
	if (!(domNode instanceof HTMLImageElement)) return null;

	return {
		node: createImageNode({
			altText: domNode.alt,
			src: domNode.src
		})
	};
}

interface ImageComponentProps {
	altText: string;
	src: string;
	url?: string;
	fileId?: string | null;
	nodeKey: NodeKey;
}

const ImageComponent: React.FC<ImageComponentProps> = ({ altText, src, url, fileId, nodeKey }) => {
	const { activeSession } = useAuth();
	const { openFileDialog } = useGlobalDialog();
	const [editor] = useLexicalComposerContext();

	const removeNode = () => {
		editor.update(() => {
			$getNodeByKey(nodeKey)?.remove();
		});
	};

	return (
		<figure
			className="group relative max-w-max"
			onMouseDown={(e) => e.preventDefault()}
			onClick={() => {
				if (fileId) openFileDialog(fileId);
			}}
		>
			<div className="absolute flex w-full items-center justify-end gap-2 p-3 opacity-0 transition-opacity group-hover:opacity-100">
				<Button
					variant="ghost"
					size="icon-xs"
					onClick={(e) => {
						e.stopPropagation();
						removeNode();
					}}
				>
					<Trash />
				</Button>
			</div>

			<img src={url ? activeSession.host + url : src} alt={altText} className="my-2 max-h-96 max-w-full rounded-lg object-contain" />
		</figure>
	);
};

export class ImageNode extends DecoratorNode<ReactNode> {
	altText: string;
	src: string;
	fileId: string | null;
	variants: ImageVariants;

	static getType(): string {
		return "image";
	}

	static clone(node: ImageNode): ImageNode {
		return new ImageNode(node.src, node.altText, node.fileId, node.variants, node.__key);
	}

	static importJSON(serializedNode: SerializedImageNode): ImageNode {
		return createImageNode({
			altText: serializedNode.altText,
			src: "",
			fileId: serializedNode.fileId,
			variants: serializedNode.urls
		}).updateFromJSON(serializedNode);
	}

	constructor(src: string, altText: string, fileId: string | null, variants: ImageVariants, key?: NodeKey) {
		super(key);
		this.src = src;
		this.altText = altText;
		this.fileId = fileId;
		this.variants = variants;
	}

	exportJSON(): SerializedImageNode {
		return {
			...super.exportJSON(),
			altText: this.altText,
			fileId: this.fileId,
			urls: this.variants
		};
	}

	setFileId(fileId: string | null): void {
		const writable = this.getWritable();
		writable.fileId = fileId;
	}

	createDOM(_config: EditorConfig): HTMLElement {
		// Inline, so the line break Lexical keeps after a trailing image does not show up as an empty line below it.
		const element = document.createElement("span");
		element.className = "inline-block max-w-full align-bottom";
		return element;
	}

	updateDOM(): false {
		return false;
	}

	decorate(): ReactNode {
		return <ImageComponent altText={this.altText} src={this.src} fileId={this.fileId} url={this.variants.md} nodeKey={this.__key} />;
	}

	exportDOM(): DOMExportOutput {
		const element = document.createElement("img");
		element.setAttribute("src", this.src);
		element.setAttribute("alt", this.altText);
		return { element };
	}

	static importDOM(): DOMConversionMap | null {
		return {
			img: () => ({
				conversion: convertImageElement,
				priority: 1
			})
		};
	}
}

export function createImageNode({ altText, src, fileId, variants }: { altText: string; src: string; fileId?: string | null; variants?: ImageVariants }): ImageNode {
	return $applyNodeReplacement(new ImageNode(src, altText, fileId ?? null, variants ?? {}));
}

export function isImageNode(node: LexicalNode | null | undefined): node is ImageNode {
	return node instanceof ImageNode;
}
