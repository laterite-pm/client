// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sendServerRequest } from "@fetch";
import { useAuth } from "@auth";
import { Note } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from "../ui/alert-dialog";

interface DeleteNoteDialogProps {
	note: Note | undefined;
	associatedId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onDeleted: () => void;
}

export const DeleteNoteDialog: React.FC<DeleteNoteDialogProps> = ({ note, associatedId, open, onOpenChange, onDeleted }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();

	const deleteNote = useMutation({
		mutationFn: async (fileId: string) => {
			const r = await sendServerRequest({ method: "DELETE", url: `/files/notes/${fileId}` }, auth);

			return r.match(
				(d) => d,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async (_data, fileId) => {
			onOpenChange(false);
			onDeleted();
			queryClient.removeQueries({ queryKey: ["note", fileId] });
			await queryClient.invalidateQueries({ queryKey: ["notes", associatedId] });
			toast.success(t("common:delete-note.deleted-toast"));
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? "Failed to delete note");
		}
	});

	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t("common:delete-note.title")}</AlertDialogTitle>
					<AlertDialogDescription>{t("common:delete-note.description", { name: note?.file_name || t("common:untitled-note-placeholder") })}</AlertDialogDescription>
				</AlertDialogHeader>

				<AlertDialogFooter>
					<AlertDialogCancel>{t("common:cancel")}</AlertDialogCancel>
					<AlertDialogAction variant="destructive" onClick={() => note && deleteNote.mutate(note.file_id)} disabled={deleteNote.isPending} loading={deleteNote.isPending}>
						{t("common:delete-note.confirm")}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
};
