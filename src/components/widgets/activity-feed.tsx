// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { fetch } from "@fetch";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { formatDistanceToNow } from "date-fns";
import { enUS, nl } from "date-fns/locale";
import { Activity as ActivityIcon, Calendar, Flag, FolderKanban, History, ListChecks, MessageSquare, Move, Pencil, Trash, UserCheck, UserMinus, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Activity, ActivityItem } from "@/components/ui/activity";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { UserDisplay } from "@/components/users/UserDisplay";
import ProjectIcon from "@/components/projects/project-icon";
import { IconName } from "lucide-react/dynamic";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { useGlobalDialog } from "@/context/dialog";
import { Loader } from "@/components/ui/loader";

const PAGE_SIZE = 25;

type FeedEntry = {
	log_id: number;
	log_entity: "task" | "comment" | "project";
	log_action: string;
	log_entity_id: string;
	log_meta: Record<string, any> | null;
	log_date: string;
	log_user_id: string;
	task_id: string | null;
	task_name: string | null;
	project_id: string | null;
	project_name: string | null;
	project_icon: IconName | null;
	project_color: string | null;
};

const icons: Record<string, React.ReactNode> = {
	create: <ListChecks />,
	trash: <Trash />,
	restore: <History />,
	"add-collaborator": <Users />,
	"remove-collaborator": <UserMinus />,
	"set-assignee": <UserCheck />,
	"set-due": <Calendar />,
	"set-priority": <Flag />,
	"section-move": <Move />
};

/** Task, comment and project activity the user is allowed to see, newest first, loading more as the list is scrolled. */
export function ActivityFeedWidget() {
	const auth = useAuth();
	const userId = auth.activeSession!.user_id;
	const { t, i18n } = useTranslation(["dashboard", "activity"]);
	const { setTaskSheet } = useGlobalDialog();

	const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
		queryKey: ["activity", "feed", userId],
		queryFn: ({ pageParam }) => fetch<FeedEntry>({ method: "GET", url: "/activity/feed", params: { limit: PAGE_SIZE, offset: pageParam } }, auth),
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => ((lastPage?.length ?? 0) < PAGE_SIZE ? undefined : lastPageParam + PAGE_SIZE),
		staleTime: 60 * 1000
	});
	const entries = data?.pages.flatMap((page) => page ?? []);

	const loadMoreRef = useIntersectionObserver({
		onIntersect: hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined
	});

	const openTask = (entry: FeedEntry) => {
		if (!entry.task_id) return;
		if (entry.project_id) setTaskSheet({ open: true, taskId: entry.task_id, associatedId: entry.project_id, associationType: "project" });
		else setTaskSheet({ open: true, taskId: entry.task_id, associatedId: userId, associationType: "assignee" });
	};

	return (
		<Card className="flex flex-col overflow-hidden">
			<CardHeader>
				<CardTitle>{t("activity.title")}</CardTitle>
				<CardDescription>{t("activity.description")}</CardDescription>
			</CardHeader>

			<CardContent className="h-120 overflow-auto">
				<Activity>
					{entries?.map((entry) => {
						const specificKey = `activity:feed.${entry.log_entity}.${entry.log_action}`;
						const key = i18n.exists(specificKey) ? specificKey : `activity:feed.${entry.log_entity}.other`;
						const change = entry.log_meta?.to;
						const components = {
							user: (
								<strong>
									<UserDisplay userId={entry.log_user_id} />
								</strong>
							),
							task: entry.task_id ? (
								<span className="cursor-pointer font-bold hover:underline" onClick={() => openTask(entry)}>
									{entry.task_name}
								</span>
							) : (
								<span>{t("activity:feed.deleted-task")}</span>
							),
							project: entry.project_id ? (
								<Link to="/app/projects/$project_id" params={{ project_id: entry.project_id }}>
									<Badge variant="gray" className="hover:bg-background-surface pl-0.5">
										<ProjectIcon size="small" icon={entry.project_icon ?? undefined} color={entry.project_color ?? undefined} />
										{entry.project_name}
									</Badge>
								</Link>
							) : (
								<span />
							),
							to: change ? (
								<Badge size="sm" color={change.status_color ?? change.priority_color} icon={change.status_icon ?? change.priority_icon ?? undefined}>
									{change.status_name ?? change.priority_name}
								</Badge>
							) : (
								<span />
							)
						};

						return (
							<ActivityItem
								key={entry.log_id}
								icon={
									entry.log_entity === "comment" ? <MessageSquare /> : entry.log_entity === "project" ? <FolderKanban /> : (icons[entry.log_action] ?? <Pencil />)
								}
								timestamp={formatDistanceToNow(new Date(entry.log_date), { addSuffix: true, locale: i18n.language.startsWith("nl") ? nl : enUS })}
								title={
									<>
										<Trans i18nKey={key} components={components} />
										{entry.log_entity !== "project" && entry.project_id && (
											<>
												{" "}
												<Trans i18nKey="activity:feed.in-project" components={components} />
											</>
										)}
									</>
								}
							/>
						);
					})}
				</Activity>

				{hasNextPage && (
					<div ref={loadMoreRef} className="flex h-14 items-center justify-center">
						<Loader />
					</div>
				)}

				{entries?.length === 0 && (
					<Empty className="min-h-64">
						<EmptyMedia variant="icon">
							<ActivityIcon />
						</EmptyMedia>
						<EmptyHeader>
							<EmptyTitle>{t("activity.empty.title")}</EmptyTitle>
							<EmptyDescription>{t("activity.empty.description")}</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)}
			</CardContent>
		</Card>
	);
}
