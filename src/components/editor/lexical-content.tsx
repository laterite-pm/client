// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn } from "@/lib/common/utils";
import { HTMLAttributes, ReactNode } from "react";
import theme from "./theme";
import { UserHoverCard } from "../users/UserHoverCard";
import { Badge } from "../ui/badge";
import { Checkbox } from "../ui/checkbox";
import { AtSign } from "lucide-react";
import { useAuth } from "@auth";

interface LexicalContentProps extends Omit<HTMLAttributes<HTMLDivElement>, "content"> {
	content: Record<string, any> | string | null | undefined;
}

interface LexicalNode {
	type: string;
	[key: string]: any;
}

const IS_BOLD = 1;
const IS_ITALIC = 2;
const IS_STRIKETHROUGH = 4;
const IS_UNDERLINE = 8;
const IS_CODE = 16;

function textClasses(format: number): string {
	const classes: string[] = [];
	if (!theme.text) return "";
	if (format & IS_BOLD && theme.text.bold) classes.push(theme.text.bold);
	if (format & IS_ITALIC && theme.text.italic) classes.push(theme.text.italic);
	if (format & IS_STRIKETHROUGH && theme.text.strikethrough) classes.push(theme.text.strikethrough);
	if (format & IS_UNDERLINE && theme.text.underline) classes.push(theme.text.underline);
	if (format & IS_STRIKETHROUGH && format & IS_UNDERLINE && theme.text.underlineStrikethrough) classes.push(theme.text.underlineStrikethrough);
	return classes.join(" ");
}

function RenderNode({ node }: { node: LexicalNode }): ReactNode {
	const { activeSession } = useAuth();

	switch (node.type) {
		case "paragraph":
			return <p className="mb-1">{renderChildren(node.children)}</p>;

		case "heading": {
			const Tag = node.tag || "h1";
			const headingClass = theme.heading?.[Tag as keyof typeof theme.heading] || "";
			return <Tag className={headingClass}>{renderChildren(node.children)}</Tag>;
		}

		case "quote":
			return <blockquote className={theme.quote}>{renderChildren(node.children)}</blockquote>;

		case "code":
			return (
				<pre className={cn("whitespace-pre-wrap", theme.code)}>
					<code>{renderChildren(node.children)}</code>
				</pre>
			);

		case "list": {
			const ListTag = node.tag || "ul";
			const listClass = node.listType === "check" ? theme.list?.checklist : ListTag === "ol" ? theme.list?.olDepth?.[0] : theme.list?.ul;
			return <ListTag className={listClass}>{renderChildren(node.children)}</ListTag>;
		}

		case "listitem":
			// Only items in a check list have a checked value, and an item wrapping a nested list has no checkbox.
			if (typeof node.checked === "boolean" && node.children?.[0]?.type !== "list") {
				return (
					<li className={cn(theme.list?.listitem, "relative", node.checked ? theme.list?.listitemChecked : theme.list?.listitemUnchecked)}>
						<span className="absolute left-0 flex h-lh items-center">
							<Checkbox checked={node.checked} disabled className="disabled:cursor-default disabled:opacity-100" />
						</span>
						{renderChildren(node.children)}
					</li>
				);
			}

			// A list item that only wraps a nested list should not show its own bullet.
			return <li className={cn(theme.list?.listitem, node.children?.[0]?.type === "list" && theme.list?.nested?.listitem)}>{renderChildren(node.children)}</li>;

		case "link":
			return (
				<a href={node.url} target={node.target || "_blank"} rel={node.rel || "noopener noreferrer"} className="text-blue-600 underline hover:text-blue-800">
					{renderChildren(node.children)}
				</a>
			);

		case "text": {
			const classes = textClasses(node.format || 0);
			if (node.format & IS_CODE) {
				return <code className={cn("rounded bg-background-elevated px-1 py-0.5 font-mono text-sm", classes)}>{node.text}</code>;
			}
			return <span className={classes}>{node.text}</span>;
		}

		case "code-highlight":
			return <span className={theme.codeHighlight?.[node.highlightType]}>{node.text}</span>;

		case "tab":
			return "\t";

		case "linebreak":
			return <br />;

		case "mention":
			return (
				<UserHoverCard userId={node.userId}>
					<span className="pointer-events-auto cursor-default">
						<Badge variant="gray" size="sm">
							<AtSign className="h-3 w-3" /> {node.displayName}
						</Badge>
					</span>
				</UserHoverCard>
			);

		case "image":
			// Saved images only store the uploaded file's urls, not the original src.
			if (!node.urls?.md) return null;
			return <img src={activeSession.host + node.urls.md} alt={node.altText || ""} className="my-2 max-h-96 max-w-full rounded-lg object-contain" />;

		default:
			if (node.children) return <>{renderChildren(node.children)}</>;
			return null;
	}
}

function renderChildren(children: LexicalNode[] | undefined): ReactNode {
	if (!children || !Array.isArray(children)) return null;
	return children.map((child, i) => <RenderNode key={i} node={child} />);
}

export default function LexicalContent({ content, className, ...props }: LexicalContentProps) {
	if (!content) return null;

	let parsed: LexicalNode | null = null;
	if (typeof content === "string") {
		try {
			parsed = JSON.parse(content);
		} catch {
			return null;
		}
	} else {
		parsed = content as LexicalNode;
	}

	if (!parsed?.root?.children) return null;

	return (
		<div className={cn("prose-sm", className)} {...props}>
			{renderChildren(parsed.root.children)}
		</div>
	);
}
