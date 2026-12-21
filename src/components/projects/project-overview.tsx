// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { fetch, fetchSingle, sendServerRequest } from "@fetch";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { addDays, startOfToday } from "date-fns";
import { Calendar, CalendarCheck, MessagesSquare, Target } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { UserAvatarGroup } from "@/components/ui/avatar-group";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { TaskStats, TaskStatusCard } from "@/components/widgets/task-status";
import Editor from "@/components/editor";
import { determineDueDateColor, formatDate } from "@/lib/common/dates";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";
import { Project, Status, Task, User } from "@/lib/common/server/entity-types";
import { projectQueryOptions } from "@/routes/app/projects/$project_id";
import { useGlobalDialog } from "@/context/dialog";
import { cn } from "@/lib/common/utils";
import { Loader } from "@/components/ui/loader";

const DEADLINES_PAGE_SIZE = 20;
const DEADLINES_DAYS_AHEAD = 14;

type ProjectOverviewStats = {
	open: TaskStats;
	overdue: TaskStats;
	completed: TaskStats;
	due: number;
	statuses: (Partial<Pick<Status, "status_id" | "status_name" | "status_color" | "status_icon" | "status_is_final">> & { count: number })[];
};

type DeadlineRow = Pick<Task, "task_id" | "task_name" | "task_due_start" | "task_due_end" | "comment_count"> &
	Partial<Pick<Status, "status_id" | "status_name" | "status_color" | "status_icon">> & {
		collaborators: Pick<User, "user_id" | "first_name" | "last_name">[];
	};

const columnWidths = { collaborators: 150, dueDate: 200, status: 160 };
const headerCellClass = "text-foreground-muted border-border border-r px-4 py-3 text-left text-xs font-medium tracking-wider uppercase";
const cellClass = "border-border flex items-center overflow-hidden border-r px-4";

export const ProjectOverview: React.FC = () => {
	const { project_id } = useParams({ from: "/app/projects/$project_id" });
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { setTaskSheet } = useGlobalDialog();
	const { t, i18n } = useTranslation(["projects", "dashboard", "common", "tasks"]);
	const today = startOfToday();

	const { data: project } = useSuspenseQuery(projectQueryOptions(project_id, auth));
	const { data: permissions } = useSuspenseQuery(mePermissionsQueryOptions(project_id, auth));
	const canUpdateProject = permissionMatch(permissions?.data, "projects:update");

	const [descriptionTitle, setDescriptionTitle] = useState(project?.project_description_title ?? "");
	// Null until edited. Not compared to the saved description because jsonb reorders keys, so the JSON never matches.
	const [description, setDescription] = useState<string | null>(null);
	const hasChanges = descriptionTitle !== (project?.project_description_title ?? "") || description !== null;

	const update = useMutation({
		mutationFn: async (data: Partial<Project>) => {
			const response = await sendServerRequest<{ project_id: string }, [], Partial<Project>>(
				{
					url: `/projects/${project_id}/update`,
					method: "PUT",
					body: data
				},
				auth
			);
			return response.match(
				(res) => res,
				(err) => {
					throw err;
				}
			);
		},
		// Awaited so the save button stays until the refetched project matches the local values.
		onSuccess: () => {
			setDescription(null);
			return queryClient.invalidateQueries({ queryKey: ["project", project_id] });
		},
		onError: (err: Error) => {
			console.error(err);
			toast.error(err.message ?? t("new.error-toast"));
		}
	});

	// Overdue tasks plus the ones due in the next two weeks; due_to also leaves out tasks without a due date.
	const dueTo = addDays(today, DEADLINES_DAYS_AHEAD).toISOString();
	const {
		data: deadlinesData,
		hasNextPage,
		isFetchingNextPage,
		fetchNextPage
	} = useInfiniteQuery({
		queryKey: ["tasks", "project-deadlines", project_id, dueTo],
		queryFn: ({ pageParam }) =>
			fetch<DeadlineRow>(
				{
					method: "GET",
					url: "/tasks",
					params: {
						association_type: "project",
						associated_id: project_id,
						columns: "task_id,task_name,task_due_start,task_due_end",
						closed: false,
						due_to: dueTo,
						order_by: "task_due_start,task_id",
						order: "asc",
						limit: DEADLINES_PAGE_SIZE,
						offset: pageParam
					}
				},
				auth
			),
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => ((lastPage?.length ?? 0) < DEADLINES_PAGE_SIZE ? undefined : lastPageParam + DEADLINES_PAGE_SIZE),
		staleTime: 60 * 1000
	});
	const deadlines = deadlinesData?.pages.flatMap((page) => page ?? []);

	const { data: overview } = useQuery({
		queryKey: ["tasks", "stats", "project-overview", project_id],
		queryFn: () => fetchSingle<ProjectOverviewStats>({ method: "GET", url: `/projects/${project_id}/overview` }, auth),
		staleTime: 60 * 1000
	});
	const statusCounts = overview?.statuses;

	const loadMoreRef = useIntersectionObserver({
		onIntersect: hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined
	});
	const totalTasks = statusCounts?.reduce((sum, status) => sum + status.count, 0) ?? 0;
	const finishedTasks = statusCounts?.filter((status) => status.status_is_final).reduce((sum, status) => sum + status.count, 0) ?? 0;
	const progress = totalTasks === 0 ? 0 : Math.round((finishedTasks / totalTasks) * 100);

	return (
		<div className="mx-auto flex w-full max-w-400 flex-col gap-4 pb-6">
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
				<TaskStatusCard metric="open" stats={overview?.open} due={overview?.due} />
				<TaskStatusCard metric="overdue" stats={overview?.overdue} />
				<TaskStatusCard metric="completed" stats={overview?.completed} />

				<Card className="flex flex-col justify-between gap-6 p-6">
					<div className="flex items-center gap-2">
						<div className="bg-info/10 text-info flex size-7 items-center justify-center rounded-md">
							<Target className="size-4" />
						</div>
						<CardDescription>{t("overview.stats.progress")}</CardDescription>
					</div>

					<div>
						<p className="text-3xl font-semibold tracking-tight">{progress}%</p>
						<Progress className="mt-2" value={progress} />
						<p className="text-foreground-muted mt-2 text-xs">{t("overview.stats.progress-subtext", { closed: finishedTasks, total: totalTasks })}</p>
					</div>
				</Card>
			</div>

			<div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
				{/* Fixed height with the text scrolling inside, so a long description or the toolbar opening never moves the rest of the page. */}
				<Card className="flex h-128 flex-col overflow-hidden xl:col-span-2">
					<CardHeader className="flex-row items-center justify-between gap-4 space-y-0 pb-3 sm:pb-3">
						<CardTitle className="flex min-h-7 flex-1 items-center">
							<input
								value={descriptionTitle}
								onChange={(e) => setDescriptionTitle(e.target.value)}
								readOnly={!canUpdateProject}
								maxLength={100}
								placeholder={t("overview.description")}
								aria-label={t("overview.description")}
								className="placeholder:text-foreground/50 w-full bg-transparent outline-none"
							/>
						</CardTitle>

						{canUpdateProject && hasChanges && (
							<Button
								size="sm"
								disabled={update.isPending}
								onClick={() =>
									update.mutate({
										...(descriptionTitle !== (project?.project_description_title ?? "") && { project_description_title: descriptionTitle }),
										...(description !== null && { project_description: description })
									})
								}
							>
								{t("common:save")}
							</Button>
						)}
					</CardHeader>

					<Editor
						initialContent={project?.project_description}
						readOnly={!canUpdateProject}
						onChange={(value) => setDescription(JSON.stringify(value))}
						focusMode="expand-on-focus"
						className="min-h-0 flex-1 overflow-y-auto rounded-none border-0"
						toolbarClassName="rounded-none border-t px-2 sm:px-5"
						inputClassName="flex-1 bg-transparent"
						excludeBlockTypes={["h1"]}
						// The card title is the top heading, so headings start one level below it. A heading 1 can still come in through
						// the project settings, a shortcut or markdown, and is shown as a heading 2.
						contentClassName="px-3 py-3 text-sm leading-relaxed sm:px-6 [&_h1]:mt-4 [&_h1]:mb-1.5 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h2]:text-base [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-sm [&>:first-child]:mt-0"
					/>
				</Card>

				<Card className="flex h-128 flex-col overflow-hidden xl:col-span-3">
					<CardHeader>
						<CardTitle>{t("overview.deadlines.title")}</CardTitle>
						<CardDescription>{t("overview.deadlines.description")}</CardDescription>
					</CardHeader>

					<div className="min-h-0 flex-1 overflow-auto">
						<div className="min-w-202.5">
							<div className="bg-background-surface border-border sticky top-0 z-10 flex border-y px-4">
								{" "}
								<div className={cn(headerCellClass, "min-w-75 flex-1")}>{t("dashboard:tasks.task")}</div>{" "}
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

							{deadlines?.map((task) => (
								<div
									key={task.task_id}
									onClick={() => setTaskSheet({ open: true, taskId: task.task_id, associatedId: project_id, associationType: "project" })}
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
											<span className="text-foreground-muted text-xs">{t("dashboard:tasks.no-collaborators")}</span>
										)}
									</div>

									<div className={cellClass} style={{ width: columnWidths.dueDate, minWidth: columnWidths.dueDate }}>
										<div className={cn("flex items-center gap-1 text-xs", determineDueDateColor(task.task_due_start, task.task_due_end))}>
											<Calendar size={12} />
											{formatDate(task.task_due_start, task.task_due_end, { year: false, weekday: true, language: i18n.language })}
										</div>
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

							{deadlines?.length === 0 && (
								<Empty className="m-6 min-h-64 w-auto">
									<EmptyMedia variant="icon">
										<CalendarCheck />
									</EmptyMedia>

									<EmptyHeader>
										<EmptyTitle>{t("overview.deadlines.empty.title")}</EmptyTitle>
										<EmptyDescription>{t("overview.deadlines.empty.description")}</EmptyDescription>
									</EmptyHeader>
								</Empty>
							)}
						</div>
					</div>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<CardTitle>{t("overview.statuses.title")}</CardTitle>
					<CardDescription>{t("overview.statuses.description")}</CardDescription>
				</CardHeader>

				<CardContent className="flex flex-col gap-6">
					<div className="bg-background-elevated flex h-3 w-full gap-0.5 overflow-hidden rounded-full">
						{statusCounts
							?.filter((status) => status.count > 0)
							.map((status) => (
								<div
									key={status.status_id ?? "none"}
									className={cn(!status.status_id && "bg-border")}
									style={{ flexGrow: status.count, backgroundColor: status.status_color ?? undefined }}
								/>
							))}
					</div>

					<div className="flex flex-wrap gap-x-10 gap-y-4">
						{statusCounts?.map((status) => (
							<div key={status.status_id ?? "none"} className="flex flex-col gap-1">
								<div className="flex items-center gap-2">
									<span className={cn("size-2 rounded-full", !status.status_id && "bg-border")} style={{ backgroundColor: status.status_color ?? undefined }} />
									<span className="text-foreground-muted text-xs">{status.status_name ?? t("tasks:group.no-status")}</span>
								</div>
								<p className="text-xl font-semibold">{status.count}</p>
							</div>
						))}
					</div>
				</CardContent>
			</Card>
		</div>
	);
};
