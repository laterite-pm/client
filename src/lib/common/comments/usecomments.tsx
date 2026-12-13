// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { AuthContext, useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast as sonnerToast } from "sonner";
import { toast } from "../toaster";

export type CommentBody = Record<string, any> | string | null;

export interface CommentRecord {
	comment_id: string;
	comment_associated_id: string;
	comment_parent_id: string | null;
	comment_user_id: string;
	comment_body: CommentBody;
	comment_created: string;
	comment_edited?: string | null;
	comment_trashed?: string | null;
	first_name?: string;
	last_name?: string;
}

export interface CommentTreeItem extends CommentRecord {
	replies: CommentTreeItem[];
}

interface CreateCommentProps {
	comment_associated_id?: string;
	comment_parent_id?: string;
	comment_body: CommentBody;
	comment_association_type?: "task";
}

interface UpdateCommentProps {
	comment_id: string;
	comment_body?: CommentBody;
	comment_trashed?: string;
}

export const getCommentsQueryKey = (associatedId: string | undefined) => ["comments", associatedId];

const PAGE_SIZE = 10;

async function fetchComments(associatedId: string | undefined, auth: AuthContext, offset: number) {
	if (!associatedId) return [];

	const comments = await fetch<CommentRecord>(
		{
			method: "GET",
			url: "/comments",
			params: {
				associated_id: associatedId,
				association_type: "task",
				columns: ["comment_id", "comment_associated_id", "comment_parent_id", "comment_user_id", "comment_body", "comment_created", "comment_edited", "comment_trashed"],
				order_by: ["comment_created", "comment_id"],
				order: "desc",
				limit: PAGE_SIZE,
				offset
			}
		},
		auth,
		{ showToastOnError: false }
	);

	return comments ?? [];
}

function buildCommentTree(comments: CommentRecord[]): CommentTreeItem[] {
	const commentsById = new Map<string, CommentTreeItem>();
	const rootComments: CommentTreeItem[] = [];

	for (const comment of comments) {
		commentsById.set(comment.comment_id, { ...comment, replies: [] });
	}

	for (const comment of commentsById.values()) {
		if (comment.comment_parent_id && commentsById.has(comment.comment_parent_id)) {
			commentsById.get(comment.comment_parent_id)!.replies.push(comment);
			continue;
		}

		rootComments.push(comment);
	}

	return rootComments;
}

export function useComments({ associatedId }: { associatedId?: string }) {
	const { t } = useTranslation(["comments", "common"]);
	const auth = useAuth();
	const queryClient = useQueryClient();
	const queryKey = getCommentsQueryKey(associatedId);

	const commentsQuery = useInfiniteQuery({
		queryKey,
		queryFn: ({ pageParam }) => fetchComments(associatedId, auth, pageParam),
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => {
			if (lastPage.length < PAGE_SIZE) return undefined;
			return lastPageParam + PAGE_SIZE;
		},
		select: (data) => buildCommentTree(data.pages.flat()),
		enabled: Boolean(associatedId)
	});

	const createComment = useMutation({
		mutationFn: async ({ comment_associated_id, comment_parent_id, comment_body }: Omit<CreateCommentProps, "comment_association_type">) => {
			if (!comment_associated_id) throw new Error("Missing comment association");

			const response = await sendServerRequest<{ comment_id: string }, [], CreateCommentProps>(
				{
					method: "POST",
					url: "/comments/create",
					body: {
						comment_associated_id,
						comment_parent_id,
						comment_body,
						comment_association_type: "task"
					}
				},
				auth
			);

			return response.match(
				(data) => data,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey });
		},
		onError: (err: any) => {
			sonnerToast.error(err.message ?? t("comments:create-error"));
		}
	});

	const updateComment = useMutation({
		mutationFn: async ({ comment_id, comment_body }: UpdateCommentProps) => {
			const response = await sendServerRequest<CommentRecord, [], Omit<UpdateCommentProps, "comment_id">>(
				{
					method: "PUT",
					url: `/comments/${comment_id}/update`,
					body: {
						comment_body
					}
				},
				auth
			);

			return response.match(
				(data) => data,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey });
		},
		onError: (err: any) => {
			sonnerToast.error(err.message ?? t("comments:update-error"));
		}
	});

	const restoreComment = useMutation({
		mutationFn: async (comment_id: string) => {
			const response = await sendServerRequest(
				{
					method: "PATCH",
					url: `/comments/${comment_id}/restore`
				},
				auth
			);

			return response.match(
				(data) => data,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey });
			toast({ message: t("comments:restored") });
		},
		onError: (err: any) => {
			sonnerToast.error(err.message ?? t("comments:restore-error"));
		}
	});

	const trashComment = useMutation({
		mutationFn: async (comment_id: string) => {
			const response = await sendServerRequest(
				{
					method: "PATCH",
					url: `/comments/${comment_id}/trash`
				},
				auth
			);

			return response.match(
				(data) => data,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async (_, comment_id) => {
			await queryClient.invalidateQueries({ queryKey });

			toast({
				message: t("comments:trashed"),
				action: {
					label: t("common:restore"),
					onClick: () => restoreComment.mutate(comment_id)
				}
			});
		},
		onError: (err: any) => {
			sonnerToast.error(err.message ?? t("comments:trash-error"));
		}
	});

	return {
		comments: commentsQuery.data ?? [],
		commentsQuery,
		createComment,
		updateComment,
		restoreComment,
		trashComment
	};
}
