// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SerializedEditorState } from "lexical";
import { toast } from "sonner";
import { fetch, fetchSingle, sendServerRequest } from "@fetch";
import { useAuth } from "@auth";
import Editor from "../editor";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Note } from "@/lib/common/server/entity-types";
import { FileAssociationType } from "@/lib/common/server/association-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";
import { NoteSidebar } from "./note-sidebar";

interface NotepadProps {
	associatedId: string;
	associationType: FileAssociationType;
	/** Note to open first. Defaults to the newest note. */
	initialNoteId?: string;
	/** Starts on a new, unsaved note instead of opening an existing one. */
	initialNewNote?: boolean;
	/** Hides the note list and its toggle, e.g. when a single note is opened in a dialog. */
	hideSidebar?: boolean;
}

export const Notepad: React.FC<NotepadProps> = ({ associatedId, associationType, initialNoteId, initialNewNote = false, hideSidebar = false }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [sidebarOpen, setSidebarOpen] = useState(true);
	const [selectedNoteId, setSelectedNoteId] = useState(initialNoteId);
	// A note opened with "New note". It is only created on the server on its first change, which sets fileId.
	// The key stays the same after that, so the editor is not remounted while the user is typing.
	const [newNote, setNewNote] = useState<{ key: string; fileId?: string } | undefined>(initialNewNote ? { key: crypto.randomUUID() } : undefined);
	const titleInput = useRef<HTMLInputElement>(null);

	const { data: permissions } = useQuery(mePermissionsQueryOptions(associatedId, auth));
	const canCreate = permissionMatch(permissions?.data, "files:create");
	const canEdit = permissionMatch(permissions?.data, "files:update");
	const canDelete = permissionMatch(permissions?.data, "files:delete");

	const { data: notes } = useQuery({
		queryKey: ["notes", associatedId],
		queryFn: () =>
			fetch<Note>(
				{
					method: "GET",
					url: "/files/notes",
					params: { associated_id: associatedId, association_type: associationType, order_by: "file_created", order: "desc" }
				},
				auth
			)
	});

	// Without any notes the empty editor acts as an unsaved new note.
	const hasUnsavedNote = newNote ? !newNote.fileId : notes?.length === 0 && canCreate;
	const openNoteId = newNote ? newNote.fileId : (selectedNoteId ?? notes?.[0]?.file_id);

	const { data: openNote } = useQuery({
		queryKey: ["note", openNoteId],
		queryFn: () => fetchSingle<Note>({ method: "GET", url: `/files/notes/${openNoteId}` }, auth),
		enabled: !!openNoteId
	});

	// Keyed on the fetched note instead of its id, because the editor only reads its content on mount.
	const editorKey = newNote?.key ?? openNote?.file_id ?? "empty";

	// The server lets the creator edit their own note without files:update. A note created in this
	// session is treated as owned right away, so the editor does not turn read-only while it is fetched.
	const canEditOpenNote = canEdit || !!newNote?.fileId || openNote?.file_user_id === auth.activeSession.user_id;
	const readOnly = hasUnsavedNote ? !canCreate : !openNoteId || !canEditOpenNote;

	const createNote = useMutation({
		mutationFn: async ({ fileName, noteContent }: { fileName: string; noteContent?: SerializedEditorState }) => {
			const body = {
				file_name: fileName,
				note_content: noteContent,
				associated_id: associatedId,
				association_type: associationType
			};

			const r = await sendServerRequest<{ file_id: string }, [], typeof body>({ method: "POST", url: "/files/notes/create", body }, auth);

			return r.match(
				(d) => d,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async (data) => {
			await queryClient.invalidateQueries({ queryKey: ["notes", associatedId] });
			setNewNote({ key: editorKey, fileId: data.data?.[0]?.file_id });
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? "Failed to create note");
		}
	});

	const updateNote = useMutation({
		mutationFn: async ({ fileId, body }: { fileId: string; body: { file_name?: string; note_content?: SerializedEditorState } }) => {
			const r = await sendServerRequest<Record<string, never>, [], typeof body>({ method: "PUT", url: `/files/notes/${fileId}/update`, body }, auth);

			return r.match(
				(d) => d,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: (_data, { fileId }) => {
			queryClient.invalidateQueries({ queryKey: ["notes", associatedId] });
			queryClient.invalidateQueries({ queryKey: ["note", fileId] });
			queryClient.invalidateQueries({ queryKey: ["browser-files", associatedId] });
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? "Failed to save note");
		}
	});

	return (
		<div className="flex h-full">
			{!hideSidebar && (
				<NoteSidebar
					open={sidebarOpen}
					notes={notes}
					openNoteId={openNoteId}
					hasUnsavedNote={hasUnsavedNote}
					canCreate={canCreate}
					canDelete={canDelete}
					associatedId={associatedId}
					onSelect={(fileId) => {
						setSelectedNoteId(fileId);
						setNewNote(undefined);
					}}
					onNewNote={() => setNewNote({ key: crypto.randomUUID() })}
				/>
			)}

			<Editor
				key={editorKey}
				initialContent={openNote?.note_content}
				saveOnBlur
				readOnly={readOnly}
				onChange={(value) => {
					if (hasUnsavedNote) {
						if (!createNote.isPending) createNote.mutate({ fileName: titleInput.current?.value ?? "", noteContent: value });
					} else if (openNoteId) {
						updateNote.mutate({ fileId: openNoteId, body: { note_content: value } });
					}
				}}
				statusBar
				toolbarStart={
					!hideSidebar && (
						<Button
							variant="ghost"
							size="icon-sm"
							onClick={() => setSidebarOpen(!sidebarOpen)}
							icon={sidebarOpen ? "panel-left-close" : "panel-left-open"}
							aria-label="Toggle sidebar"
							className="mr-4"
						/>
					)
				}
				className="h-full min-h-0 flex-1"
				toolbarClassName="shrink-0 rounded-none border-x-0 border-t-0 border-b px-10 py-4"
				inputClassName="min-h-0 flex-1 overflow-y-auto rounded-none border-none bg-transparent pt-12"
				contentClassName="mx-auto w-full max-w-4xl px-5 py-6"
				header={
					<Input
						key={editorKey}
						ref={titleInput}
						autoFocus={hasUnsavedNote}
						readOnly={readOnly}
						defaultValue={openNote?.file_name}
						onBlur={(e) => {
							if (hasUnsavedNote) {
								if (e.target.value && !createNote.isPending) createNote.mutate({ fileName: e.target.value });
							} else if (openNoteId && e.target.value !== openNote?.file_name) {
								updateNote.mutate({ fileId: openNoteId, body: { file_name: e.target.value } });
							}
						}}
						placeholder={t("common:untitled-note-placeholder")}
						className="mx-auto h-auto w-full max-w-4xl rounded-none border-none bg-transparent px-5 text-2xl font-bold tracking-tight shadow-none focus-visible:ring-0 md:text-3xl"
					/>
				}
			/>
		</div>
	);
};
