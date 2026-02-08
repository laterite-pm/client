// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Button } from "@/components/ui/button";
import { useEditor } from "@/context/editor";
import { cn } from "@/lib/common/utils";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { FORMAT_TEXT_COMMAND } from "lexical";

const ToolbarStyles = () => {
	const [editor] = useLexicalComposerContext();
	const { toolbarState } = useEditor();

	return (
		<div className="flex items-center gap-0.5 p-1">
			<Button
				variant="ghost"
				size="sm"
				onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold")}
				className={cn("px-2", toolbarState.isBold && "bg-background-elevated")}
				icon="bold"
				aria-label="Format Bold"
			/>
			<Button
				variant="ghost"
				size="sm"
				onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic")}
				className={cn("px-2", toolbarState.isItalic && "bg-background-elevated")}
				icon="italic"
				aria-label="Format Italic"
			/>
			<Button
				variant="ghost"
				size="sm"
				onClick={() => editor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline")}
				className={cn("px-2", toolbarState.isUnderline && "bg-background-elevated")}
				icon="underline"
				aria-label="Format Underline"
			/>
		</div>
	);
};

export default ToolbarStyles;
