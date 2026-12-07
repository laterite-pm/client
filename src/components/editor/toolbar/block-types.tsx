// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { getCodeLanguageOptions, getLanguageFriendlyName } from "@lexical/code-prism";
import { $isCodeNode } from "@lexical/code";
import { $getSelection, $isRangeSelection } from "lexical";
import { Pilcrow, Heading1, Heading2, Heading3, List, ListTodo, ListOrdered, ChevronDown, TextQuote, SquareCode } from "lucide-react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { Kbd } from "@/components/ui/kbd";
import { SHORTCUTS } from "../plugins/shortcuts/shortcuts";
import { Button } from "@/components/ui/button";
import { formatBulletList, formatNumberedList, formatParagraph, formatHeading, formatCheckList, formatQuote, formatCode } from "./utils";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { useEditor, blockTypes } from "@/context/editor";

interface ToolbarBlockTypesProps {
	exclude?: string[];
}

const ToolbarBlockTypes = ({ exclude = [] }: ToolbarBlockTypesProps) => {
	const [editor] = useLexicalComposerContext();
	const { toolbarState } = useEditor();
	const showParagraph = !exclude.includes("paragraph");
	const showHeading1 = !exclude.includes("h1");
	const showHeading2 = !exclude.includes("h2");
	const showHeading3 = !exclude.includes("h3");
	const showHeadings = showHeading1 || showHeading2 || showHeading3;
	const showBulletList = !exclude.includes("bullet");
	const showNumberedList = !exclude.includes("number");
	const showCheckList = !exclude.includes("check");
	const showLists = showBulletList || showNumberedList || showCheckList;
	const showQuote = !exclude.includes("quote");
	const showCode = !exclude.includes("code");

	return (
		<div className="flex items-center gap-0.5 p-1">
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost" size="sm" className="w-auto border-0 bg-transparent px-2">
						{blockTypes[toolbarState.blockType]}
						<ChevronDown className="ml-2 size-4 opacity-50" />
					</Button>
				</DropdownMenuTrigger>

				<DropdownMenuContent className="w-60">
					{showParagraph && (
						<DropdownMenuItem onClick={() => formatParagraph(editor)}>
							<Pilcrow className="size-4" />
							Paragraph
							<DropdownMenuShortcut>
								<Kbd>{SHORTCUTS.NORMAL}</Kbd>
							</DropdownMenuShortcut>
						</DropdownMenuItem>
					)}
					{showHeadings && (
						<DropdownMenuGroup>
							{showParagraph && <DropdownMenuSeparator />}
							{showHeading1 && (
								<DropdownMenuItem onClick={() => formatHeading(editor, toolbarState.blockType, "h1")}>
									<Heading1 className="size-4" />
									Heading 1
									<DropdownMenuShortcut>
										<Kbd>{SHORTCUTS.HEADING1}</Kbd>
									</DropdownMenuShortcut>
								</DropdownMenuItem>
							)}
							{showHeading2 && (
								<DropdownMenuItem onClick={() => formatHeading(editor, toolbarState.blockType, "h2")}>
									<Heading2 className="size-4" />
									Heading 2
									<DropdownMenuShortcut>
										<Kbd>{SHORTCUTS.HEADING2}</Kbd>
									</DropdownMenuShortcut>
								</DropdownMenuItem>
							)}
							{showHeading3 && (
								<DropdownMenuItem onClick={() => formatHeading(editor, toolbarState.blockType, "h3")}>
									<Heading3 className="size-4" />
									Heading 3
									<DropdownMenuShortcut>
										<Kbd>{SHORTCUTS.HEADING3}</Kbd>
									</DropdownMenuShortcut>
								</DropdownMenuItem>
							)}
						</DropdownMenuGroup>
					)}
					{showLists && (
						<DropdownMenuGroup>
							{(showParagraph || showHeadings) && <DropdownMenuSeparator />}
							{showBulletList && (
								<DropdownMenuItem onClick={() => formatBulletList(editor, toolbarState.blockType)}>
									<List className="size-4" />
									Bullet list
									<DropdownMenuShortcut>
										<Kbd>{SHORTCUTS.BULLET_LIST}</Kbd>
									</DropdownMenuShortcut>
								</DropdownMenuItem>
							)}
							{showNumberedList && (
								<DropdownMenuItem onClick={() => formatNumberedList(editor, toolbarState.blockType)}>
									<ListOrdered className="size-4" />
									Numbered list
									<DropdownMenuShortcut>
										<Kbd>{SHORTCUTS.NUMBERED_LIST}</Kbd>
									</DropdownMenuShortcut>
								</DropdownMenuItem>
							)}
							{showCheckList && (
								<DropdownMenuItem onClick={() => formatCheckList(editor, toolbarState.blockType)}>
									<ListTodo className="size-4" />
									Check list
									<DropdownMenuShortcut>
										<Kbd>{SHORTCUTS.CHECK_LIST}</Kbd>
									</DropdownMenuShortcut>
								</DropdownMenuItem>
							)}
						</DropdownMenuGroup>
					)}
					{showQuote && (
						<>
							{(showParagraph || showHeadings || showLists) && <DropdownMenuSeparator />}
							<DropdownMenuItem onClick={() => formatQuote(editor, toolbarState.blockType)}>
								<TextQuote className="size-4" />
								Quote
								<DropdownMenuShortcut>
									<Kbd>{SHORTCUTS.QUOTE}</Kbd>
								</DropdownMenuShortcut>
							</DropdownMenuItem>
						</>
					)}
					{showCode && (
						<>
							{(showParagraph || showHeadings || showLists || showQuote) && <DropdownMenuSeparator />}
							<DropdownMenuItem onClick={() => formatCode(editor, toolbarState.blockType)}>
								<SquareCode className="size-4" />
								Code block
								<DropdownMenuShortcut>
									<Kbd>{SHORTCUTS.CODE_BLOCK}</Kbd>
								</DropdownMenuShortcut>
							</DropdownMenuItem>
						</>
					)}
				</DropdownMenuContent>
			</DropdownMenu>

			{toolbarState.blockType === "code" && (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="sm" className="w-auto border-0 bg-transparent px-2">
							{getLanguageFriendlyName(toolbarState.codeLanguage)}
							<ChevronDown className="ml-2 size-4 opacity-50" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent className="max-h-80 overflow-y-auto">
						{getCodeLanguageOptions().map(([language, friendlyName]) => (
							<DropdownMenuItem
								key={language}
								onClick={() =>
									editor.update(() => {
										const selection = $getSelection();
										if (!$isRangeSelection(selection)) return;

										const codeNode = selection.anchor.getNode().getTopLevelElement();
										if ($isCodeNode(codeNode)) codeNode.setLanguage(language);
									})
								}
							>
								{friendlyName}
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</div>
	);
};

export default ToolbarBlockTypes;
