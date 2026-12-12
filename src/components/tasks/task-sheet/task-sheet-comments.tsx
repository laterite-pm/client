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
import { MentionableUser } from "@/components/editor/plugins/mentions";
import { Loader } from "@/components/ui/loader";

interface TaskSheetCommentsProps {
	associatedId?: string;
	mentionableUsers?: MentionableUser[];
	onMentionsAdded?: () => void;
}

interface TaskSheetCommentEditorProps {
	associatedId?: string;
	mentionableUsers?: MentionableUser[];
	onCommentCreated?: (content: SerializedEditorState) => void;
}

interface CommentItemProps {
	associatedId?: string;
	mentionableUsers?: MentionableUser[];
	comment: CommentTreeItem;
	isReply?: boolean;
	onReply: (parentId: string, content: SerializedEditorState) => void;
	isSubmitting: boolean;
}

const CommentItem: React.FC<CommentItemProps> = ({ associatedId, mentionableUsers, comment, isReply = false, onReply, isSubmitting }) => {
	const { t, i18n } = useTranslation(["comments", "common"]);
	const { activeSession } = useAuth();
	const { trashComment, restoreComment } = useComments({ associatedId });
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

					{!isReply && !comment.comment_trashed && (
						<Button onClick={() => setReplyOpen(!replyOpen)} variant="ghost" size="xs" className="text-foreground-muted -ms-2">
							<Reply size={12} /> {t("comments:reply")}
						</Button>
					)}

					{replyOpen && (
						<div className="mt-2">
							<CommentReplyEditor
								associatedId={associatedId}
								mentionableUsers={mentionableUsers}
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
							<CommentItem associatedId={associatedId} mentionableUsers={mentionableUsers} comment={reply} isReply onReply={onReply} isSubmitting={isSubmitting} />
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
	associatedId,
	mentionableUsers,
	onClose,
	onSubmit,
	isSubmitting
}: {
	associatedId?: string;
	mentionableUsers?: MentionableUser[];
	onClose: () => void;
	onSubmit: (content: SerializedEditorState) => void;
	isSubmitting: boolean;
}) => {
	const { t } = useTranslation(["comments", "common"]);
	const auth = useAuth();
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
			tools={["history", "styles", "lists", "images"]}
			focusMode="expand-on-focus"
			autoFocus
			mentionableUsers={mentionableUsers}
			contentClassName="px-4 py-2 text-sm"
			onChange={(v) => setValue(v)}
			onBlur={(isEmpty) => {
				if (isEmpty) onClose();
			}}
			onSubmit={submit}
			uploadImage={async (file) => {
				if (!associatedId) return null;

				const formData = new FormData();
				formData.set("meta", JSON.stringify({ associated_id: associatedId, association_type: "task" }));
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
			}}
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

export const TaskSheetComments: React.FC<TaskSheetCommentsProps> = ({ associatedId, mentionableUsers, onMentionsAdded }) => {
	const { t } = useTranslation("comments");
	const { comments, commentsQuery, createComment } = useComments({ associatedId });
	const commentsTopRef = useRef<HTMLDivElement>(null);
	const loadMoreRef = useIntersectionObserver({
		onIntersect: commentsQuery.hasNextPage && !commentsQuery.isFetchingNextPage ? () => void commentsQuery.fetchNextPage() : undefined
	});

	const onCommentCreated = (content: SerializedEditorState) => {
		commentsTopRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
		if (containsMention(content.root)) onMentionsAdded?.();
	};

	const addReply = (parentId: string, content: SerializedEditorState) => {
		createComment.mutate(
			{
				comment_associated_id: associatedId,
				comment_parent_id: parentId,
				comment_body: content as Record<string, any>
			},
			{
				onSuccess: () => {
					if (containsMention(content.root)) onMentionsAdded?.();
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
							<CommentItem associatedId={associatedId} mentionableUsers={mentionableUsers} comment={comment} onReply={addReply} isSubmitting={createComment.isPending} />
							{i < comments.length - 1 && <Separator className="mt-4" />}
						</div>
					))}

				{commentsQuery.hasNextPage && (
					<div ref={loadMoreRef} className="flex h-14 items-center justify-center">
						<Loader />
					</div>
				)}
			</div>

			<TaskSheetCommentEditor associatedId={associatedId} mentionableUsers={mentionableUsers} onCommentCreated={onCommentCreated} />
		</div>
	);
};

const TaskSheetCommentEditor: React.FC<TaskSheetCommentEditorProps> = ({ associatedId, mentionableUsers, onCommentCreated }) => {
	const { t } = useTranslation("comments");
	const [newComment, setNewComment] = useState<SerializedEditorState | null>(null);
	const [newCommentEditorKey, setNewCommentEditorKey] = useState(0);
	const { createComment } = useComments({ associatedId });
	const auth = useAuth();

	const submitNewComment = () => {
		if (!newComment || !associatedId || createComment.isPending) return;
		createComment.mutate(
			{
				comment_associated_id: associatedId,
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
				tools={["history", "styles", "lists", "images"]}
				focusMode="expand-on-focus"
				mentionableUsers={mentionableUsers}
				contentClassName="px-4 py-2 text-sm"
				onChange={(v) => setNewComment(v)}
				onSubmit={submitNewComment}
				uploadImage={async (file) => {
					if (!associatedId) return null;

					const formData = new FormData();
					formData.set("meta", JSON.stringify({ associated_id: associatedId, association_type: "task" }));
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
				}}
				actions={(isEmpty, isUploading) => (
					<>
						<span className="text-muted-foreground/40 flex items-center gap-1 text-[11px]">
							{t("post-shortcut")}
							<span className="mx-0.5">·</span>
							{t("newline-shortcut")}
						</span>

						<Button
							size="xs"
							disabled={isEmpty || isUploading || !associatedId || createComment.isPending}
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
