// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useRef, useState } from "react";
import { UserAvatar } from "@/components/ui/avatar";
import Editor from "@/components/editor";
import LexicalContent from "@/components/editor/lexical-content";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/common/utils";
import { Button } from "@/components/ui/button";
import { EllipsisVertical, MessageSquareDashed, Reply, Trash, Undo2 } from "lucide-react";
import { SerializedEditorState } from "lexical";
import { Separator } from "@/components/ui/separator";
import { CommentTreeItem, useComments } from "@/lib/common/comments/usecomments";
import { useAuth } from "@auth";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/common/dates";
import { enUS, nl } from "date-fns/locale";
import { sendServerRequest } from "@fetch";
import { toast } from "sonner";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { containsMention } from "@/lib/common/editor/node";
import { Loader } from "@/components/ui/loader";
import { useTaskSheet } from "./context";

interface TaskSheetCommentEditorProps {
	onCommentCreated?: (content: SerializedEditorState) => void;
}

interface CommentItemProps {
	comment: CommentTreeItem;
	isReply?: boolean;
	onReply: (parentId: string, content: SerializedEditorState) => void;
	isSubmitting: boolean;
}

const CommentItem: React.FC<CommentItemProps> = ({ comment, isReply = false, onReply, isSubmitting }) => {
	const { t, i18n } = useTranslation(["comments", "common"]);
	const { activeSession } = useAuth();
	const { taskId, permissions } = useTaskSheet();
	const { trashComment, restoreComment } = useComments({ associatedId: taskId });
	const [replyOpen, setReplyOpen] = useState(false);
	const locale = i18n.language.startsWith("nl") ? nl : enUS;

	return (
		<div className="flex items-start justify-between">
			<div className={cn("group flex gap-3")}>
				<UserAvatar className="mt-0.5 h-7 w-7 shrink-0 text-[9px]" user_id={comment.comment_user_id} first_name={comment.first_name} last_name={comment.last_name} />

				<div className="min-w-0 flex-1">
					<div className="flex items-center gap-1.5">
						<span className="text-sm leading-none font-medium">
							{comment.first_name} {comment.last_name}
						</span>
						<span className="text-foreground-muted text-xs leading-none">{formatDistanceToNow(new Date(comment.comment_created), { addSuffix: true, locale })}</span>
					</div>
					<div className={cn("mt-1 text-sm", comment.comment_trashed && "text-foreground-muted italic")}>
						{comment.comment_trashed ? t("comments:deleted-on", { date: formatDate(comment.comment_trashed) }) : <LexicalContent content={comment.comment_body} />}
					</div>

					{!isReply && !comment.comment_trashed && permissions.comment && (
						<Button onClick={() => setReplyOpen(!replyOpen)} variant="ghost" size="xs" className="text-foreground-muted -ms-2">
							<Reply size={12} /> {t("comments:reply")}
						</Button>
					)}

					{replyOpen && permissions.comment && (
						<div className="mt-2">
							<CommentReplyEditor
								isSubmitting={isSubmitting}
								onClose={() => setReplyOpen(false)}
								onSubmit={(content) => {
									onReply(comment.comment_id, content);
									setReplyOpen(false);
								}}
							/>
						</div>
					)}

					{comment.replies?.map((reply) => (
						<div key={reply.comment_id} className="mt-3">
							<CommentItem comment={reply} isReply onReply={onReply} isSubmitting={isSubmitting} />
						</div>
					))}
				</div>
			</div>

			{comment.comment_user_id === activeSession.user_id && (
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="icon-xs">
							<EllipsisVertical />
						</Button>
					</DropdownMenuTrigger>

					<DropdownMenuContent className="w-64" align="end">
						<DropdownMenuGroup>
							<DropdownMenuItem
								variant={comment.comment_trashed ? "default" : "destructive"}
								onClick={() => {
									if (comment.comment_trashed) restoreComment.mutate(comment.comment_id);
									else trashComment.mutate(comment.comment_id);
								}}
							>
								{comment.comment_trashed ? <Undo2 /> : <Trash />}
								{comment.comment_trashed ? t("comments:restore") : t("comments:delete")}
							</DropdownMenuItem>
						</DropdownMenuGroup>
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</div>
	);
};

const CommentReplyEditor = ({
	onClose,
	onSubmit,
	isSubmitting
}: {
	onClose: () => void;
	onSubmit: (content: SerializedEditorState) => void;
	isSubmitting: boolean;
}) => {
	const { t } = useTranslation(["comments", "common"]);
	const auth = useAuth();
	const { taskId, permissions, mentionableUsers } = useTaskSheet();
	const [value, setValue] = useState<SerializedEditorState | null>(null);
	const [editorKey, setEditorKey] = useState(0);

	const submit = () => {
		if (!value || isSubmitting) return;
		onSubmit(value);
		setValue(null);
		setEditorKey((k) => k + 1);
	};

	return (
		<Editor
			key={editorKey}
			placeholder="comments:reply-placeholder"
			tools={permissions.createFiles ? ["history", "styles", "lists", "images"] : ["history", "styles", "lists"]}
			focusMode="expand-on-focus"
			autoFocus
			mentionableUsers={mentionableUsers}
			contentClassName="px-4 py-2 text-sm"
			onChange={(v) => setValue(v)}
			onBlur={(isEmpty) => {
				if (isEmpty) onClose();
			}}
			onSubmit={submit}
			uploadImage={
				permissions.createFiles
					? async (file) => {
							if (!taskId) return null;

							const formData = new FormData();
							formData.set("meta", JSON.stringify({ associated_id: taskId, association_type: "task" }));
							formData.append("files", file);

							const result = await sendServerRequest<{ file_ids: string[] }, [], FormData>({ method: "POST", url: "/files/upload", body: formData }, auth);

							return result.match(
								(response) => response.data?.[0]?.file_ids?.[0] ?? null,
								(err) => {
									console.error(err);
									toast.error(err.message);
									return null;
								}
							);
						}
					: undefined
			}
			actions={(isEmpty, isUploading) => (
				<>
					<Button size="xs" variant="ghost" onClick={onClose}>
						{t("common:cancel")}
					</Button>
					<Button size="xs" disabled={isEmpty || isUploading || isSubmitting} loading={isUploading} onClick={submit}>
						{t("comments:reply")}
					</Button>
				</>
			)}
		/>
	);
};

export const TaskSheetComments: React.FC = () => {
	const { t } = useTranslation("comments");
	const { taskId, permissions, refetchCollaborators, refetchActivity } = useTaskSheet();
	const { comments, commentsQuery, createComment } = useComments({ associatedId: taskId });
	const commentsTopRef = useRef<HTMLDivElement>(null);
	const loadMoreRef = useIntersectionObserver({
		onIntersect: commentsQuery.hasNextPage && !commentsQuery.isFetchingNextPage ? () => void commentsQuery.fetchNextPage() : undefined
	});

	const onCommentCreated = (content: SerializedEditorState) => {
		commentsTopRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
		if (containsMention(content.root)) {
			refetchCollaborators();
			refetchActivity();
		}
	};

	const addReply = (parentId: string, content: SerializedEditorState) => {
		createComment.mutate(
			{
				comment_associated_id: taskId,
				comment_parent_id: parentId,
				comment_body: content as Record<string, any>
			},
			{
				onSuccess: () => {
					if (containsMention(content.root)) {
						refetchCollaborators();
						refetchActivity();
					}
				}
			}
		);
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div ref={commentsTopRef} className="flex flex-1 scroll-mt-14 flex-col gap-4 px-6 py-6">
				{!commentsQuery.isFetching && comments.length < 1 && (
					<div className="flex flex-1 flex-col items-center justify-center gap-2 py-12">
						<MessageSquareDashed className="text-muted-foreground/30 h-10 w-10" />
						<p className="text-muted-foreground/50 text-sm">{t("empty")}</p>
					</div>
				)}

				{comments.length > 0 &&
					comments.map((comment, i) => (
						<div key={comment.comment_id}>
							<CommentItem comment={comment} onReply={addReply} isSubmitting={createComment.isPending} />
							{i < comments.length - 1 && <Separator className="mt-4" />}
						</div>
					))}

				{commentsQuery.hasNextPage && (
					<div ref={loadMoreRef} className="flex h-14 items-center justify-center">
						<Loader />
					</div>
				)}
			</div>

			{permissions.comment && <TaskSheetCommentEditor onCommentCreated={onCommentCreated} />}
		</div>
	);
};

const TaskSheetCommentEditor: React.FC<TaskSheetCommentEditorProps> = ({ onCommentCreated }) => {
	const { t } = useTranslation("comments");
	const [newComment, setNewComment] = useState<SerializedEditorState | null>(null);
	const [newCommentEditorKey, setNewCommentEditorKey] = useState(0);
	const { taskId, permissions, mentionableUsers } = useTaskSheet();
	const { createComment } = useComments({ associatedId: taskId });
	const auth = useAuth();

	const submitNewComment = () => {
		if (!newComment || !taskId || createComment.isPending) return;
		createComment.mutate(
			{
				comment_associated_id: taskId,
				comment_body: newComment as Record<string, any>
			},
			{
				onSuccess: () => {
					onCommentCreated?.(newComment);
					setNewComment(null);
					setNewCommentEditorKey((k) => k + 1);
				}
			}
		);
	};

	return (
		<div className="bg-background/50 sticky bottom-0 z-10 px-2 pb-2 backdrop-blur">
			<Editor
				key={newCommentEditorKey}
				placeholder="comments:comment-placeholder"
				tools={permissions.createFiles ? ["history", "styles", "lists", "images"] : ["history", "styles", "lists"]}
				focusMode="expand-on-focus"
				mentionableUsers={mentionableUsers}
				contentClassName="px-4 py-2 text-sm"
				onChange={(v) => setNewComment(v)}
				onSubmit={submitNewComment}
				uploadImage={
					permissions.createFiles
						? async (file) => {
								if (!taskId) return null;

								const formData = new FormData();
								formData.set("meta", JSON.stringify({ associated_id: taskId, association_type: "task" }));
								formData.append("files", file);

								const result = await sendServerRequest<{ file_ids: string[] }, [], FormData>({ method: "POST", url: "/files/upload", body: formData }, auth);

								return result.match(
									(response) => response.data?.[0]?.file_ids?.[0] ?? null,
									(err) => {
										console.error(err);
										toast.error(err.message);
										return null;
									}
								);
							}
						: undefined
				}
				actions={(isEmpty, isUploading) => (
					<>
						<span className="text-muted-foreground/40 flex items-center gap-1 text-[11px]">
							{t("post-shortcut")}
							<span className="mx-0.5">·</span>
							{t("newline-shortcut")}
						</span>

						<Button
							size="xs"
							disabled={isEmpty || isUploading || !taskId || createComment.isPending}
							loading={isUploading || createComment.isPending}
							onClick={submitNewComment}
							icon="send"
						>
							{t("submit")}
						</Button>
					</>
				)}
			/>
		</div>
	);
};
