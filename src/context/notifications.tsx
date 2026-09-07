// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect } from "react";
import { InfiniteData, useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { fetch, fetchSingle, sendServerRequest } from "@fetch";
import { toast } from "@/lib/common/toaster";
import { NotificationDelivery } from "@/components/notifications/notification-toast";
import { TaskCommentMentionToast, TaskCommentToast } from "@/components/notifications/task-comment";
import { TaskCollaboratorAddToast } from "@/components/notifications/task-collaborator-add";
import { TaskAssigneeSetToast } from "@/components/notifications/task-assignee-set";
import { TaskStatusUpdateToast } from "@/components/notifications/task-status-update";
import { TaskPriorityUpdateToast } from "@/components/notifications/task-priority-update";
import { ProjectInviteToast } from "@/components/notifications/project-invite";

const notificationsQueryKey = ["notifications", "list"];
const unreadCountQueryKey = ["notifications", "unread-count"];
const PAGE_SIZE = 25;

type NotificationPages = InfiniteData<Array<NotificationDelivery>, number>;

export function notificationToast(data: NotificationDelivery) {
	if (data.notification_association_type === "task.comment") {
		return <TaskCommentToast data={data} />;
	}
	if (data.notification_association_type === "task.comment_mention") {
		return <TaskCommentMentionToast data={data} />;
	}
	if (data.notification_association_type === "task.collaborator_add") {
		return <TaskCollaboratorAddToast data={data} />;
	}
	if (data.notification_association_type === "task.assignee_set") {
		return <TaskAssigneeSetToast data={data} />;
	}
	if (data.notification_association_type === "task.status_update") {
		return <TaskStatusUpdateToast data={data} />;
	}
	if (data.notification_association_type === "task.priority_update") {
		return <TaskPriorityUpdateToast data={data} />;
	}
	if (data.notification_association_type === "project.invite") {
		return <ProjectInviteToast data={data} />;
	}
	return null;
}

function useNotificationStream() {
	const { activeSession } = useAuth();
	const queryClient = useQueryClient();
	const token = activeSession?.access_token;

	useEffect(() => {
		if (!token) return;

		let socket: WebSocket;
		let timer: ReturnType<typeof setTimeout>;
		const seen = new Set<string>();

		const connect = () => {
			socket = new WebSocket(`${activeSession.host.replace(/^http/, "ws")}/api/internal/notifications/stream?token=${token}`);

			socket.onmessage = (event) => {
				const data: NotificationDelivery | { type: "sync" } = JSON.parse(event.data);
				if ("type" in data || seen.has(data.delivery_id)) return;

				seen.add(data.delivery_id);
				queryClient.setQueryData<NotificationPages>(notificationsQueryKey, (old) =>
					!old || old.pages.some((page) => page.some((n) => n.delivery_id === data.delivery_id))
						? old
						: { ...old, pages: [[data, ...old.pages[0]], ...old.pages.slice(1)] }
				);
				if (data.delivery_read_at === null) {
					queryClient.setQueryData<number>(unreadCountQueryKey, (count) => (count === undefined ? count : count + 1));
				}

				const message = notificationToast(data);
				if (message) {
					toast({
						id: data.delivery_id,
						className: "transition-colors has-data-clickable:cursor-pointer has-data-clickable:hover:[--normal-border:var(--color-primary)]",
						message
					});
					return;
				}

				const { icon, color } = data.notification_payload;
				toast({ message: data.notification_payload.message, icon: icon ?? undefined, color: color ?? undefined });
			};
			socket.onclose = () => (timer = setTimeout(connect, 3_000));
			socket.onerror = () => socket.close();
		};
		connect();

		return () => {
			clearTimeout(timer);
			socket.onclose = null;
			socket.close();
		};
	}, [token]);
}

export interface Notification extends NotificationDelivery {
	notification_id: string;
	notification_created: string;
	first_name: string;
	last_name: string;
}

export function NotificationsProvider({ children }: { children: React.ReactNode }) {
	useNotificationStream();
	return children;
}

export function useNotifications() {
	const auth = useAuth();
	const queryClient = useQueryClient();

	const { data, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
		queryKey: notificationsQueryKey,
		queryFn: async ({ pageParam }) => (await fetch<Notification>({ method: "GET", url: "/notifications", params: { limit: PAGE_SIZE, offset: pageParam } }, auth)) ?? [],
		initialPageParam: 0,
		// The offset is the loaded count, so notifications the stream prepended are not fetched again.
		getNextPageParam: (lastPage, allPages) => (lastPage.length < PAGE_SIZE ? undefined : allPages.flat().length)
	});
	const notifications = data?.pages.flat() ?? [];

	const { data: unreadCount = 0 } = useQuery({
		queryKey: unreadCountQueryKey,
		queryFn: async () => (await fetchSingle<{ count: number }>({ method: "GET", url: "/notifications/unread-count" }, auth))?.count ?? 0
	});

	const { mutateAsync: markRead } = useMutation({
		mutationFn: async (deliveryId: string) => {
			// Read from the cache rather than the closure, as callers may hold on to a stale markRead
			const notification = queryClient
				.getQueryData<NotificationPages>(notificationsQueryKey)
				?.pages.flat()
				.find((n) => n.delivery_id === deliveryId);
			if (!notification || notification.delivery_read_at !== null) return false;

			const result = await sendServerRequest({ method: "PATCH", url: `/notifications/delivery/${deliveryId}/read` }, auth);
			return result.isOk();
		},
		onSuccess: (updated, deliveryId) => {
			if (!updated) return;
			queryClient.setQueryData<NotificationPages>(
				notificationsQueryKey,
				(old) =>
					old && {
						...old,
						pages: old.pages.map((page) => page.map((n) => (n.delivery_id === deliveryId ? { ...n, delivery_read_at: new Date().toISOString() } : n)))
					}
			);
			queryClient.setQueryData<number>(unreadCountQueryKey, (count) => (count === undefined ? count : Math.max(0, count - 1)));
		}
	});

	return { notifications, unreadCount, markRead, fetchNextPage, hasNextPage, isFetchingNextPage };
}
