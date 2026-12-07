// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { CodePrismExtension } from "@lexical/code-prism";
import { HistoryExtension } from "@lexical/history";
import { LinkNode } from "@lexical/link";
import { ListNode, ListItemNode } from "@lexical/list";
import { HeadingNode, QuoteNode } from "@lexical/rich-text";
import { BOLD_STAR, CHECK_LIST, CODE, HEADING, ITALIC_STAR, ORDERED_LIST, QUOTE, STRIKETHROUGH, UNORDERED_LIST } from "@lexical/markdown";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { SelectionAlwaysOnDisplay } from "@lexical/react/LexicalSelectionAlwaysOnDisplay";
import { RichTextPlugin } from "@lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalErrorBoundary } from "@lexical/react/LexicalErrorBoundary";
import { ListPlugin } from "@lexical/react/LexicalListPlugin";
import { CheckListPlugin } from "@lexical/react/LexicalCheckListPlugin";
import { MarkdownShortcutPlugin } from "@lexical/react/LexicalMarkdownShortcutPlugin";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { $getNodeByKey, COMMAND_PRIORITY_HIGH, defineExtension, EditorState, KEY_DOWN_COMMAND, SerializedEditorState } from "lexical";
import { Fragment, ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { isEditorEmpty } from "@/lib/common/editor/utils";
import { blockTypes, EditorProvider } from "@/context/editor";
import EditorToolbar from "./toolbar";
import ToolbarHistory from "./toolbar/history";
import ToolbarDivider from "./toolbar/divider";
import ToolbarBlockTypes from "./toolbar/block-types";
import ToolbarStyles from "./toolbar/styles";
import ToolbarLists from "./toolbar/lists";
import ToolbarImages from "./toolbar/images";
import ShortcutsPlugin from "./plugins/shortcuts";
import MentionsPlugin from "./plugins/mentions";
import ImagesPlugin from "./plugins/images";
import CheckboxesPlugin from "./plugins/checkboxes";
import MarkdownPastePlugin from "./plugins/markdown-paste";
import { isImageNode, ImageNode } from "./plugins/images/node";
import { MentionNode } from "./plugins/mentions/node";
import theme from "./theme";
import { EditorStatusBar } from "./statusbar";

const markdownTransformers = [HEADING, QUOTE, CODE, CHECK_LIST, UNORDERED_LIST, ORDERED_LIST, BOLD_STAR, ITALIC_STAR, STRIKETHROUGH];

export type EditorTool = "history" | "blockTypes" | "styles" | "lists" | "images";

interface EditorProps {
	/** Serialized editor state to start with. Only read on mount, so give the editor a new `key` to reset it. */
	initialContent?: string | object | null;
	placeholder?: string;
	id?: string;
	name?: string;

	/** Toolbar tools in display order. The toolbar is hidden when there are no tools and no `toolbarStart` or `toolbarEnd`. */
	tools?: EditorTool[];
	/** Custom toolbar content rendered before the tools. */
	toolbarStart?: ReactNode;
	/** Custom toolbar content rendered at the right end of the toolbar. */
	toolbarEnd?: ReactNode;
	excludeBlockTypes?: (keyof typeof blockTypes)[];

	/**
	 * How the editor looks while it is not focused.
	 * - `always-expanded`: the toolbar is always visible.
	 * - `expand-on-focus`: the toolbar and actions are hidden until the editor is focused.
	 * - `compact`: like `expand-on-focus`, and the input has no border, or a dashed one when empty.
	 */
	focusMode?: "always-expanded" | "expand-on-focus" | "compact";
	autoFocus?: boolean;
	/** Makes the text non editable and hides the toolbar tools. `toolbarStart` and `toolbarEnd` stay visible. */
	readOnly?: boolean;
	/** Adds vim style modal editing, starting in normal mode. */
	vimMode?: boolean;
	/** Shows a bar below the text with the cursor position and word count. Always shown with `vimMode`, because it displays the vim mode. */
	statusBar?: boolean;

	onChange?: (value: SerializedEditorState) => void;
	/** Only calls `onChange` when the editor loses focus. Use this when every change is a server request. */
	saveOnBlur?: boolean;
	onBlur?: (isEmpty: boolean) => void;
	/** Called when Enter is pressed in a non-empty editor that has no image uploads in progress. Shift+Enter still adds a new line. */
	onSubmit?: () => void;
	/** Uploads an inserted or pasted image and returns its file id. The image is removed again when this returns null. */
	uploadImage?: (file: File) => Promise<string | null>;

	/** Rendered inside the input, above the text. */
	header?: ReactNode;
	/**
	 * Rendered inside the input, below the text. Hidden with the toolbar when `focusMode` hides it.
	 * Disable submitting while `isUploading`, because images only get their file id once the upload is done.
	 */
	actions?: (isEmpty: boolean, isUploading: boolean) => ReactNode;

	className?: string;
	/** The same as className, but only applied when the compact mode is active. */
	compactClassName?: string;
	toolbarClassName?: string;
	inputClassName?: string;
	/** The same as inputClassName, but only applied when the compact mode is active. */
	compactInputClassName?: string;
	/** Applied to both the text and the placeholder, so padding and text size stay aligned. */
	contentClassName?: string;
	/** The same as contentClassName, but only applied when the compact mode is active. */
	compactContentClassName?: string;
}

/**
 * Renders a rich text editor with a toolbar. Without props it is an always visible editor with
 * history, block type, text style and list tools.
 */
export function Editor({ initialContent, ...props }: EditorProps) {
	// Created once so the editor is not rebuilt when initialContent changes.
	const [extension] = useState(() =>
		defineExtension({
			name: "lt-editor",
			namespace: "lt-editor",
			theme,
			onError: (error: Error) => console.error(error),
			dependencies: [CodePrismExtension, HistoryExtension],
			nodes: [HeadingNode, QuoteNode, ListNode, ListItemNode, LinkNode, MentionNode, ImageNode],
			$initialEditorState: typeof initialContent === "string" ? initialContent : initialContent ? JSON.stringify(initialContent) : undefined
		})
	);

	return (
		<LexicalExtensionComposer extension={extension} contentEditable={null}>
			<EditorProvider>
				<EditorContent {...props} />
			</EditorProvider>
		</LexicalExtensionComposer>
	);
}

function EditorContent({
	placeholder = "common:textarea-placeholder",
	id,
	name,
	tools = ["history", "blockTypes", "styles", "lists"],
	toolbarStart,
	toolbarEnd,
	excludeBlockTypes,
	focusMode = "always-expanded",
	autoFocus = false,
	readOnly = false,
	vimMode = false,
	statusBar = false,
	onChange,
	saveOnBlur = false,
	onBlur,
	onSubmit,
	uploadImage,
	header,
	actions,
	className,
	compactClassName,
	toolbarClassName,
	inputClassName,
	compactInputClassName,
	contentClassName,
	compactContentClassName
}: Omit<EditorProps, "initialContent">) {
	const [editor] = useLexicalComposerContext();
	const { t } = useTranslation();
	const [focused, setFocused] = useState(false);
	const [isEmpty, setIsEmpty] = useState(true);
	const [uploadingImageCount, setUploadingImageCount] = useState(0);
	const unsavedState = useRef<EditorState | null>(null);
	const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

	const expanded = focusMode === "always-expanded" || focused;
	const compact = focusMode === "compact" && !focused;
	const hasToolbar = (!readOnly && tools.length > 0) || !!toolbarStart || !!toolbarEnd;

	useEffect(() => {
		editor.setEditable(!readOnly);
	}, [readOnly, editor]);

	useEffect(() => {
		return editor.registerUpdateListener(({ editorState }) => {
			editorState.read(() => {
				setIsEmpty(isEditorEmpty());
			});
		});
	}, [editor]);

	useEffect(() => {
		if (!autoFocus) return;

		const frame = requestAnimationFrame(() => editor.focus());
		return () => cancelAnimationFrame(frame);
	}, [autoFocus, editor]);

	useEffect(() => {
		if (!onSubmit) return;

		return editor.registerCommand(
			KEY_DOWN_COMMAND,
			(event: KeyboardEvent) => {
				if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey) || isEmpty) return false;
				event.preventDefault();
				if (uploadingImageCount === 0) onSubmit();
				return true;
			},
			COMMAND_PRIORITY_HIGH
		);
	}, [editor, isEmpty, uploadingImageCount, onSubmit]);

	const save = () => {
		if (saveOnBlur && unsavedState.current) onChange?.(unsavedState.current.toJSON());
		unsavedState.current = null;
		setHasUnsavedChanges(false);
	};

	const onImageAdded = async (file: File, nodeKey: string) => {
		if (!uploadImage) return;

		setUploadingImageCount((count) => count + 1);
		try {
			const fileId = await uploadImage(file);
			// Discrete, so onChange has the file id before submitting is allowed again.
			editor.update(
				() => {
					const node = $getNodeByKey(nodeKey);
					if (fileId && isImageNode(node)) node.setFileId(fileId);
					else node?.remove();
				},
				{ discrete: true }
			);
		} finally {
			setUploadingImageCount((count) => count - 1);
		}
	};

	return (
		<div
			onFocus={() => !readOnly && setFocused(true)}
			onBlur={(event) => {
				// Moving focus between the toolbar and the text should not count as leaving the editor.
				if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;

				setFocused(false);
				onBlur?.(isEmpty);
				save();
			}}
			className={cn("flex flex-col rounded-lg border", expanded || readOnly ? "cursor-text" : "cursor-pointer", className, compact && compactClassName)}
		>
			{hasToolbar && (
				<EditorToolbar
					className={cn(
						"sticky top-0 z-10 rounded-t-lg transition-all",
						focusMode !== "always-expanded" && (focused ? "max-h-10 opacity-100" : "max-h-0 opacity-0"),
						toolbarClassName
					)}
				>
					{toolbarStart}
					{toolbarStart && !readOnly && tools.length > 0 && <ToolbarDivider />}

					{!readOnly &&
						tools.map((tool, index) => (
							<Fragment key={tool}>
								{index > 0 && <ToolbarDivider />}
								{tool === "history" && <ToolbarHistory />}
								{tool === "blockTypes" && <ToolbarBlockTypes exclude={excludeBlockTypes} />}
								{tool === "styles" && <ToolbarStyles />}
								{tool === "lists" && <ToolbarLists />}
								{tool === "images" && <ToolbarImages onImageAdded={onImageAdded} />}
							</Fragment>
						))}

					{toolbarEnd && <div className="ml-auto flex items-center gap-1">{toolbarEnd}</div>}
				</EditorToolbar>
			)}

			<div
				onClick={(event) => {
					if (event.target === event.currentTarget) editor.focus();
				}}
				className={cn(
					"bg-input relative flex flex-col transition-all",
					inputClassName,
					expanded && hasToolbar && "rounded-t-none",
					compact && (isEmpty ? "border-dashed bg-transparent" : "border-transparent"),
					compact && compactInputClassName
				)}
			>
				{header}

				<div className="relative flex flex-1 flex-col">
					<RichTextPlugin
						contentEditable={
							<ContentEditable
								id={id}
								name={name}
								className={cn("flex-1 px-5 py-3 transition-all outline-none", contentClassName, compact && compactContentClassName)}
								aria-placeholder={t(placeholder)}
								placeholder={
									<div
										className={cn(
											"text-foreground/50 pointer-events-none absolute inset-x-0 top-0 px-5 py-3",
											contentClassName,
											compact && "text-center",
											compact && compactContentClassName
										)}
									>
										{t(placeholder)}
									</div>
								}
							/>
						}
						ErrorBoundary={LexicalErrorBoundary}
					/>
					<CheckboxesPlugin />

					{(statusBar || vimMode) && <EditorStatusBar vimMode={vimMode} saved={!hasUnsavedChanges} onSave={save} />}
				</div>

				{actions && (
					<div
						// Keeps focus in the text, so clicking a disabled button or a button that disables itself does not collapse the editor.
						onMouseDown={(event) => event.preventDefault()}
						className={cn(
							"flex items-center justify-between overflow-hidden px-4 transition-all",
							expanded ? "max-h-10 border-t py-1.5 opacity-100" : "pointer-events-none max-h-0 border-t-0 py-0 opacity-0"
						)}
					>
						{actions(isEmpty, uploadingImageCount > 0)}
					</div>
				)}
			</div>

			<SelectionAlwaysOnDisplay />
			<ListPlugin />
			<CheckListPlugin />
			<MentionsPlugin />
			<ShortcutsPlugin />
			{tools.includes("images") && <ImagesPlugin onImageAdded={onImageAdded} />}
			<MarkdownShortcutPlugin transformers={markdownTransformers} />
			<MarkdownPastePlugin transformers={markdownTransformers} />
			<OnChangePlugin
				ignoreSelectionChange
				onChange={(editorState) => {
					if (saveOnBlur) {
						unsavedState.current = editorState;
						setHasUnsavedChanges(true);
					} else {
						onChange?.(editorState.toJSON());
					}
				}}
			/>
		</div>
	);
}
