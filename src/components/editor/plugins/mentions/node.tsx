// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Badge } from "@/components/ui/badge";
import { UserHoverCard } from "@/components/users/UserHoverCard";
import {
	$applyNodeReplacement,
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
import { AtSign } from "lucide-react";
import { ReactNode } from "react";

export type SerializedMentionNode = Spread<
	{
		displayName: string;
		userId: string;
	},
	SerializedLexicalNode
>;

function convertMentionElement(domNode: HTMLElement): DOMConversionOutput | null {
	const textContent = domNode.textContent;
	const displayName = domNode.getAttribute("data-lexical-display-name");
	const userId = domNode.getAttribute("data-lexical-user-id");

	if (textContent !== null) {
		const node = createMentionNode(typeof displayName === "string" ? displayName : textContent, typeof userId === "string" ? userId : "");
		return {
			node
		};
	}

	return null;
}

function MentionComponent({ displayName, userId }: { displayName: string; userId: string }) {
	return (
		<UserHoverCard userId={userId}>
			<span className="pointer-events-auto cursor-default">
				<Badge variant="gray" size="sm">
					<AtSign className="h-3 w-3" /> {displayName}
				</Badge>
			</span>
		</UserHoverCard>
	);
}

export class MentionNode extends DecoratorNode<ReactNode> {
	displayName: string;
	userId: string;

	static getType(): string {
		return "mention";
	}

	static clone(node: MentionNode): MentionNode {
		return new MentionNode(node.displayName, node.userId, node.__key);
	}

	static importJSON(serializedNode: SerializedMentionNode): MentionNode {
		return createMentionNode(serializedNode.displayName, serializedNode.userId).updateFromJSON(serializedNode);
	}

	constructor(displayName: string, userId: string, key?: NodeKey) {
		super(key);
		this.displayName = displayName;
		this.userId = userId;
	}

	exportJSON(): SerializedMentionNode {
		return {
			...super.exportJSON(),
			displayName: this.displayName,
			userId: this.userId
		};
	}

	createDOM(_config: EditorConfig): HTMLElement {
		return document.createElement("span");
	}

	updateDOM(): false {
		return false;
	}

	decorate(): ReactNode {
		return <MentionComponent displayName={this.displayName} userId={this.userId} />;
	}

	exportDOM(): DOMExportOutput {
		const element = document.createElement("span");
		element.setAttribute("data-lexical-mention", "true");
		element.setAttribute("data-lexical-user-id", this.userId);
		element.setAttribute("data-lexical-display-name", this.displayName);
		element.textContent = this.displayName;
		return { element };
	}

	static importDOM(): DOMConversionMap | null {
		return {
			span: (domNode: HTMLElement) => {
				if (!domNode.hasAttribute("data-lexical-mention")) {
					return null;
				}
				return {
					conversion: convertMentionElement,
					priority: 1
				};
			}
		};
	}

	isInline(): true {
		return true;
	}
}

export function createMentionNode(displayName: string, userId: string): MentionNode {
	return $applyNodeReplacement(new MentionNode(displayName, userId));
}

export function isMentionNode(node: LexicalNode | null | undefined): node is MentionNode {
	return node instanceof MentionNode;
}
