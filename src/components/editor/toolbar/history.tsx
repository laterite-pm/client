// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Button } from "@/components/ui/button";
import { HistoryExtension } from "@lexical/history";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useExtensionSignalValue } from "@lexical/react/useExtensionSignalValue";
import { REDO_COMMAND, UNDO_COMMAND } from "lexical";

const ToolbarHistory = () => {
	const [editor] = useLexicalComposerContext();
	const canUndo = useExtensionSignalValue(HistoryExtension, "canUndo");
	const canRedo = useExtensionSignalValue(HistoryExtension, "canRedo");

	return (
		<div className="flex items-center gap-0.5 p-1">
			<Button
				variant="ghost"
				disabled={!canUndo}
				size="sm"
				onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)}
				icon="undo-2"
				className="px-2"
				aria-label="Undo"
			/>
			<Button
				variant="ghost"
				size="sm"
				className="px-2"
				disabled={!canRedo}
				onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)}
				icon="redo-2"
				aria-label="Redo"
			/>
		</div>
	);
};

export default ToolbarHistory;
