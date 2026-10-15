// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useAuth } from "@auth";
import { fetch } from "@fetch";
import { useInfiniteQuery } from "@tanstack/react-query";
import { startOfToday } from "date-fns";
import { useTranslation } from "react-i18next";
import { Calendar, CalendarCheck, CalendarPlus, CheckCircle2, CircleDashed, MessagesSquare } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { UserAvatarGroup } from "@/components/ui/avatar-group";
import { Badge } from "@/components/ui/badge";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Status, Task, User } from "@/lib/common/server/entity-types";
import { determineDueDateColor, formatDate } from "@/lib/common/dates";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { useGlobalDialog } from "@/context/dialog";
import { cn } from "@/lib/common/utils";
import { Loader } from "@/components/ui/loader";

const PAGE_SIZE = 20;

const columnWidths = { collaborators: 150, dueDate: 200, status: 160 };
const headerCellClass = "text-foreground-muted border-border border-r px-4 py-3 text-left text-xs font-medium tracking-wider uppercase";
const cellClass = "border-border flex items-center overflow-hidden border-r px-4";

type Tab = "overdue" | "upcoming" | "completed";

const tabs: Record<Tab, Record<string, string | boolean>> = {
	upcoming: { closed: false, order_by: "task_due_start,task_id", order: "asc" },
	overdue: { closed: false, order_by: "task_due_start,task_id", order: "asc" },
	completed: { closed: true, order_by: "task_closed,task_id", order: "desc" }
};

type TaskRow = Pick<Task, "task_id" | "task_name" | "task_due_start" | "task_due_end" | "comment_count"> &
	Partial<Pick<Status, "status_id" | "status_name" | "status_color" | "status_icon">> & {
		collaborators: Pick<User, "user_id" | "first_name" | "last_name">[];
	};

export function TaskTableWidget() {
	const auth = useAuth();
	const userId = auth.activeSession!.user_id;
	const { setTaskSheet } = useGlobalDialog();
	const { t, i18n } = useTranslation(["dashboard", "common", "tasks"]);
	const [tab, setTab] = useState<Tab>("upcoming");

	const today = startOfToday().toISOString();
	const dueParams = tab === "overdue" ? { due_to: today } : tab === "upcoming" ? { due_from: today } : {};

	const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
		queryKey: ["tasks", "widget", userId, tab, today],
		queryFn: ({ pageParam }) =>
			fetch<TaskRow>(
				{
					method: "GET",
					url: "/tasks",
					params: {
						association_type: "assignee",
						columns: "task_id,task_name,task_due_start,task_due_end",
						...tabs[tab],
						...dueParams,
						limit: PAGE_SIZE,
						offset: pageParam
					}
				},
				auth
			),
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => ((lastPage?.length ?? 0) < PAGE_SIZE ? undefined : lastPageParam + PAGE_SIZE),
		staleTime: 60 * 1000
	});
	const tasks = data?.pages.flatMap((page) => page ?? []);

	const loadMoreRef = useIntersectionObserver({
		onIntersect: hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined
	});

	return (
		<Card className="overflow-hidden">
			<CardHeader className="flex-row items-end justify-between space-y-0">
				<div>
					<CardTitle>{t("tasks.title")}</CardTitle>
					<CardDescription className="mt-1.5">{t("tasks.description")}</CardDescription>
				</div>

				<Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
					<TabsList>
						{Object.keys(tabs).map((value) => (
							<TabsTrigger key={value} value={value}>
								{t(`tasks.tabs.${value}`)}
							</TabsTrigger>
						))}
					</TabsList>
				</Tabs>
			</CardHeader>

			<div className="h-120 overflow-auto">
				<div className="min-w-202.5">
					<div className="bg-background-surface border-border sticky top-0 z-10 flex border-y px-4">
						<div className={cn(headerCellClass, "min-w-75 flex-1")}>{t("tasks.task")}</div>
						<div className={headerCellClass} style={{ width: columnWidths.collaborators, minWidth: columnWidths.collaborators }}>
							{t("common:collaborators")}
						</div>
						<div className={headerCellClass} style={{ width: columnWidths.dueDate, minWidth: columnWidths.dueDate }}>
							{t("common:due-date")}
						</div>
						<div className={headerCellClass} style={{ width: columnWidths.status, minWidth: columnWidths.status }}>
							{t("common:status")}
						</div>
					</div>

					{tasks?.map((task) => (
						<div
							key={task.task_id}
							onClick={() => setTaskSheet({ open: true, taskId: task.task_id, associatedId: userId, associationType: "assignee" })}
							className="hover:bg-background-elevated border-border flex cursor-pointer border-b px-4"
						>
							<div className="border-border flex min-w-75 flex-1 items-center justify-between border-r px-4 py-2">
								<span className="truncate text-sm font-medium">{task.task_name}</span>
								{!!task.comment_count && (
									<span className="text-2xs flex items-center gap-1">
										<MessagesSquare size={12} /> {task.comment_count}
									</span>
								)}
							</div>

							<div className={cellClass} style={{ width: columnWidths.collaborators, minWidth: columnWidths.collaborators }}>
								{task.collaborators.length > 0 ? (
									<UserAvatarGroup size="sm" users={task.collaborators} />
								) : (
									<span className="text-foreground-muted text-xs">{t("tasks.no-collaborators")}</span>
								)}
							</div>

							<div className={cellClass} style={{ width: columnWidths.dueDate, minWidth: columnWidths.dueDate }}>
								{task.task_due_start ? (
									<div className={cn("flex items-center gap-1 text-xs", determineDueDateColor(task.task_due_start, task.task_due_end))}>
										<Calendar size={12} />
										{formatDate(task.task_due_start, task.task_due_end, { year: false, weekday: true, language: i18n.language })}
									</div>
								) : (
									<Avatar className="border-input-border size-7 border border-dashed text-xs">
										<AvatarFallback className="bg-transparent">
											<CalendarPlus className="text-foreground-muted size-3" />
										</AvatarFallback>
									</Avatar>
								)}
							</div>

							<div className={cellClass} style={{ width: columnWidths.status, minWidth: columnWidths.status }}>
								{task.status_id ? (
									<Badge color={task.status_color} icon={task.status_icon ?? undefined}>
										{task.status_name}
									</Badge>
								) : (
									<span className="text-foreground-muted text-xs">{t("tasks:group.no-status")}</span>
								)}
							</div>
						</div>
					))}

					{hasNextPage && (
						<div ref={loadMoreRef} className="flex h-14 items-center justify-center">
							<Loader />
						</div>
					)}

					{tasks?.length === 0 && (
						<Empty className="m-6 min-h-64 w-auto">
							<EmptyMedia variant="icon">{tab === "overdue" ? <CheckCircle2 /> : tab === "upcoming" ? <CalendarCheck /> : <CircleDashed />}</EmptyMedia>
							<EmptyHeader>
								<EmptyTitle>{t(`tasks.empty.${tab}.title`)}</EmptyTitle>
								<EmptyDescription>{t(`tasks.empty.${tab}.description`)}</EmptyDescription>
							</EmptyHeader>
						</Empty>
					)}
				</div>
			</div>
		</Card>
	);
}
