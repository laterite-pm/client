// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Button } from "@/components/ui/button";
import { formatBulletList, formatCheckList, formatNumberedList } from "./utils";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEditor } from "@/context/editor";
import { cn } from "@/lib/common/utils";

const ToolbarLists = () => {
	const [editor] = useLexicalComposerContext();
	const { toolbarState } = useEditor();
	return (
		<div className="flex items-center gap-0.5 p-1">
			<Button
				variant="ghost"
				size="sm"
				onClick={() => formatBulletList(editor, toolbarState.blockType)}
				className={cn("px-2", toolbarState.blockType === "bullet" && "bg-background-surface")}
				icon="list"
				aria-label="Bullet list"
			/>
			<Button
				variant="ghost"
				size="sm"
				onClick={() => formatNumberedList(editor, toolbarState.blockType)}
				className={cn("px-2", toolbarState.blockType === "number" && "bg-background-surface")}
				icon="list-ordered"
				aria-label="Numbered list"
			/>
			<Button
				variant="ghost"
				size="sm"
				onClick={() => formatCheckList(editor, toolbarState.blockType)}
				className={cn("px-2", toolbarState.blockType === "check" && "bg-background-surface")}
				icon="list-todo"
				aria-label="Check list"
			/>
		</div>
	);
};

export default ToolbarLists;
