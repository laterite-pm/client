// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import { cn } from "@/lib/common/utils";
import { Note } from "@/lib/common/server/entity-types";
import { DeleteNoteDialog } from "./delete-note-dialog";

interface NoteSidebarProps {
	open: boolean;
	notes: Note[] | null | undefined;
	openNoteId: string | undefined;
	hasUnsavedNote: boolean;
	canCreate: boolean;
	canDelete: boolean;
	associatedId: string;
	onSelect: (fileId: string | undefined) => void;
	onNewNote: () => void;
}

export const NoteSidebar: React.FC<NoteSidebarProps> = ({ open, notes, openNoteId, hasUnsavedNote, canCreate, canDelete, associatedId, onSelect, onNewNote }) => {
	const { t } = useTranslation();
	const [noteToDelete, setNoteToDelete] = useState<Note>();
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

	return (
		<div className={cn("h-full w-0 overflow-hidden border-r opacity-0 transition-all", open && "w-60 opacity-100")}>
			<ScrollArea className="h-full w-60">
				{canCreate && (
					<div className="p-2 pb-0">
						<Button variant="outline" className="w-full" onClick={onNewNote}>
							<Plus />
							{t("common:new-note")}
						</Button>
					</div>
				)}

				<ul className="flex flex-col gap-0.5 p-2">
					{hasUnsavedNote && (
						<li className="bg-background-elevated flex flex-col gap-0.5 rounded-md px-3 py-2">
							<span className="truncate text-sm font-medium">{t("common:untitled-note-placeholder")}</span>
							<span className="text-foreground-muted text-xs">{formatDistanceToNow(new Date(), { addSuffix: true })}</span>
						</li>
					)}

					{notes?.map((note) => (
						<li key={note.file_id} className="group relative">
							<button
								type="button"
								onClick={() => onSelect(note.file_id)}
								className={cn(
									"hover:bg-background-elevated flex w-full cursor-pointer flex-col gap-0.5 rounded-md py-2 pr-9 pl-3 text-left",
									note.file_id === openNoteId && "bg-background-elevated"
								)}
							>
								<span className="truncate text-sm font-medium">{note.file_name || t("common:untitled-note-placeholder")}</span>
								<span className="text-foreground-muted truncate text-xs">{note.note_preview}</span>
								<span className="text-foreground-muted text-xs">{formatDistanceToNow(note.file_created, { addSuffix: true })}</span>
							</button>

							{canDelete && (
								<Button
									variant="ghost"
									size="icon-sm"
									onClick={() => {
										setNoteToDelete(note);
										setDeleteDialogOpen(true);
									}}
									aria-label={t("common:delete-note.title")}
									className="hover:bg-background-overlay hover:text-danger absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
								>
									<Trash2 />
								</Button>
							)}
						</li>
					))}
				</ul>
			</ScrollArea>

			<DeleteNoteDialog
				note={noteToDelete}
				associatedId={associatedId}
				open={deleteDialogOpen}
				onOpenChange={setDeleteDialogOpen}
				onDeleted={() => {
					if (noteToDelete?.file_id === openNoteId) onSelect(undefined);
				}}
			/>
		</div>
	);
};
