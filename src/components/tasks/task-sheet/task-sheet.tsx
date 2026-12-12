// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AuthContext, useAuth } from "@auth";
import { Project, Status } from "@/lib/common/server/entity-types";
import { Task, User } from "@/lib/common/server/entity-types";
import { fetch, sendServerRequest } from "@fetch";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useCallback, useState } from "react";
import { ChevronRight, LockKeyhole, LogOut, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { TaskSheetFiles } from "./task-sheet-files";
import { TaskSheetHeader } from "./task-sheet-header";
import { fetchAssignee, TaskSheetDetails } from "./task-sheet-details";
import { TaskSheetCollaborators } from "./task-sheet-collaborators";
import { useTask } from "@/lib/common/tasks/usetask";
import { useGlobalDialog } from "@/context/dialog";
import { UserSelect } from "@/components/ui/user-select";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { TaskSheetActivity } from "./task-sheet-activity";
import { useActivity } from "@/lib/common/useactivity";
import Editor from "@/components/editor";
import { TaskSheetComments } from "./task-sheet-comments";
import { TaskSheetSubtasks } from "./task-sheet-subtasks";
import { taskSectionsQueryKey } from "../query";
import { cn } from "@/lib/common/utils";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";

const fetchTask = async (taskId: string | undefined, associatedId: string | undefined, authContext: AuthContext) => {
	if (typeof taskId === "undefined") return null;

	const r = await sendServerRequest<Task, [Project, Status]>(
		{
			method: "GET",
			url: `/tasks/${taskId}`,
			params: {
				columns: ["task_id", "task_description", "task_name", "task_due_start", "task_due_end"],
				associated_id: associatedId,
				include_parents: true
			}
		},
		authContext
	);

	return r.match(
		(d) => d.data?.[0] ?? null,
		(err) => {
			if (err.error !== "insufficient-permissions") toast.error(err.message);
			throw err;
		}
	);
};

const fetchCollaborators = async (taskId: string | undefined, authContext: AuthContext) => {
	if (typeof taskId === "undefined") return null;

	return await fetch<User>(
		{
			method: "GET",
			url: `/tasks/${taskId}/collaborators`,
			params: { columns: ["first_name", "last_name", "user_id", "email"] }
		},
		authContext,
		{ showToastOnError: false }
	);
};

export const TaskSheet = () => {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { update, addCollaborators, removeCollaborators } = useTask();
	const { t } = useTranslation(["task", "common"]);
	const { setTaskSheet, closeTaskSheet, taskSheet } = useGlobalDialog();
	const {
		data: task,
		refetch,
		error
	} = useQuery<Awaited<ReturnType<typeof fetchTask>>, LateriteServerResponse>({
		queryKey: ["task", taskSheet["taskId"], taskSheet["associatedId"]],
		// Assignee associations have no status, without an associated ID the server returns the first project association.
		queryFn: () => fetchTask(taskSheet["taskId"], taskSheet["associationType"] === "assignee" ? undefined : taskSheet["associatedId"], auth),
		enabled: taskSheet["open"],
		retry: (count, err) => err.error !== "insufficient-permissions" && count < 3
	});

	const { data: collaborators, refetch: refetchCollaborators } = useQuery({
		queryKey: ["task-collaborators", taskSheet["taskId"]],
		queryFn: () => fetchCollaborators(taskSheet["taskId"], auth),
		enabled: taskSheet["open"]
	});

	const { data: taskPermissions } = useQuery({
		...mePermissionsQueryOptions(taskSheet["taskId"], auth),
		enabled: taskSheet["open"] && !!taskSheet["taskId"]
	});
	const canUpdateTask = permissionMatch(taskPermissions?.data, "tasks:update");

	// Shares its cache with the assignee shown in the task details.
	const { data: assignee } = useQuery({
		queryKey: ["task-assignee", taskSheet["taskId"]],
		queryFn: () => fetchAssignee(taskSheet["taskId"], auth),
		enabled: taskSheet["open"]
	});

	const {
		activity,
		refetch: refetchActivity,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage
	} = useActivity({
		entity: "task",
		entityId: taskSheet["taskId"],
		enabled: taskSheet["open"]
	});

	const [scrolled, setScrolled] = useState(false);

	const updateTask = useCallback(
		async (column: keyof Task, value: string | number) => {
			const data: Partial<Task> = {
				[column]: value
			};

			if (typeof taskSheet["taskId"] === "undefined") {
				console.error("Task ID is undefined");
				toast.error("Error while updating task");
				return;
			}

			const r = await update(data, taskSheet["taskId"]);

			r.match(
				async (r) => {
					if (r.status === 204) {
						await refetch();
						refetchActivity();
						refetchCollaborators();
						queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });
					}
				},
				(err) => {
					console.error(err);
					toast.error("Error while updating task");
				}
			);
		},
		[auth, taskSheet["taskId"]]
	);

	const addTaskCollaborator = useCallback(
		async (userId: string) => {
			const r = await addCollaborators([userId], taskSheet["taskId"]);

			r.match(
				(_) => {
					refetchCollaborators();
					refetchActivity();
				},
				(err) => {
					console.error(err);
					toast.error((err as Record<string, any>).message ?? err);
				}
			);
		},
		[taskSheet["taskId"]]
	);

	const removeTaskCollaborator = useCallback(
		async (userId: string) => {
			const r = await removeCollaborators([userId], taskSheet["taskId"]);

			r.match(
				async (_) => {
					if (userId !== auth.activeSession?.user_id) {
						refetchCollaborators();
						refetchActivity();
						return;
					}

					queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });

					// Leaving takes away your access when the task is not in a project you can see.
					const refetched = await refetch();
					if (refetched.error?.error === "insufficient-permissions") {
						closeTaskSheet();
						return;
					}

					refetchCollaborators();
					refetchActivity();
				},
				(err) => {
					console.error(err);
					toast.error(err.error === "collaborator-is-assignee" ? t("tasks:remove-collaborator-assignee") : err.message);
				}
			);
		},
		[taskSheet["taskId"]]
	);

	return (
		<Sheet
			onOpenChange={() =>
				setTaskSheet((ts) => {
					return {
						...ts,
						open: !taskSheet["open"]
					};
				})
			}
			open={taskSheet["open"]}
		>
			<SheetContent
				hasCloseIcon={false}
				aria-describedby={undefined}
				side={taskSheet.expanded ? "center" : "right"}
				containerClassName={cn(taskSheet.expanded && "sm:p-3")}
				className={cn("relative overflow-hidden", taskSheet.expanded && "mx-auto h-[82vh] max-h-208 max-w-6xl")}
			>
				{error?.error === "insufficient-permissions" && (
					<div className="bg-background/50 absolute top-12 right-0 bottom-0 left-0 z-50 flex flex-col items-center justify-center gap-2 p-6 text-center backdrop-blur">
						<div className="bg-muted mb-2 flex size-12 items-center justify-center rounded-full">
							<LockKeyhole className="text-muted-foreground size-6" />
						</div>

						<p className="text-xl font-semibold">{t("tasks:no-access.title")}</p>
						<p className="text-muted-foreground max-w-sm text-sm">{t("tasks:no-access.description")}</p>
					</div>
				)}

				<SheetHeader className="border-b py-2">
					<TaskSheetHeader onlyShowClose={error?.error === "insufficient-permissions"} />
				</SheetHeader>

				<div className={cn("flex min-h-0 flex-1", taskSheet.expanded ? "flex-col lg:flex-row" : "flex-col")}>
					<div className="flex min-h-0 min-w-0 flex-1 flex-col">
						<div className={cn("px-6 pt-6 pb-4 transition-all", scrolled && "border-b pt-1 pb-1")}>
							{!!task?.parents?.length && (
								<div className="text-foreground-muted mb-1 flex items-center gap-1 text-xs">
									{task.parents.map((parent, i) => (
										<Fragment key={parent.task_id}>
											<Button
												variant="ghost-muted"
												size="xs"
												className="-ms-2 min-w-0"
												contentClassName="block truncate"
												onClick={() => setTaskSheet((ts) => ({ ...ts, taskId: parent.task_id, associatedId: undefined, associationType: undefined }))}
											>
												{parent.task_name}
											</Button>

											{i + 1 !== task.parents?.length && <ChevronRight className="size-3 shrink-0" />}
										</Fragment>
									))}
								</div>
							)}

							<SheetTitle
								key={task?.task_name}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										e.currentTarget.blur();
									} else if (e.key === "Escape") {
										// Keeps the sheet open, it closes on an Escape that reaches the document.
										e.stopPropagation();
										e.preventDefault();
										e.currentTarget.textContent = task?.task_name ?? null;
										e.currentTarget.blur();
									}
								}}
								onBlur={(e) => {
									const title = e.currentTarget.textContent?.trim();

									if (!title || title === task?.task_name) {
										e.currentTarget.textContent = task?.task_name ?? null;
										return;
									}

									updateTask("task_name", title);
								}}
								contentEditable={!!task}
								suppressContentEditableWarning
								className={cn(
									"focus:ring-primary/20 -mx-1.5 origin-left cursor-text rounded px-1.5 text-2xl transition-transform outline-none focus:ring-2",
									scrolled && "scale-75"
								)}
							>
								{task?.task_name}
							</SheetTitle>
						</div>

						<div onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
							<div className={cn("flex flex-col gap-6 px-6 pt-4 pb-4", taskSheet.expanded && "mx-auto w-full max-w-5xl")}>
								{!taskSheet.expanded && (
									<TaskSheetDetails
										taskId={taskSheet["taskId"]}
										task={task}
										open={taskSheet["open"]}
										refetchActivity={refetchActivity}
										refetchCollaborators={refetchCollaborators}
									/>
								)}

								<div data-slot="sheet-description" className="flex flex-col gap-2">
									<label htmlFor="description">{t("common:description")}</label>

									<Editor
										key={`${taskSheet["taskId"]}-${!!task?.task_description}`}
										initialContent={task?.task_description}
										placeholder="tasks:description-placeholder"
										tools={["history", "blockTypes", "styles", "lists", "images"]}
										focusMode="compact"
										saveOnBlur
										className="max-h-90 overflow-y-auto"
										inputClassName="bg-background-surface/50"
										onChange={(v) => updateTask("task_description", JSON.stringify(v))}
										uploadImage={async (file) => {
											if (!taskSheet["taskId"]) return null;

											const formData = new FormData();
											formData.set("meta", JSON.stringify({ associated_id: taskSheet["taskId"], association_type: "task" }));
											formData.append("files", file);

											const result = await sendServerRequest<{ file_ids: string[] }, [], FormData>(
												{ method: "POST", url: "/files/upload", body: formData },
												auth
											);

											return result.match(
												(response) => response.data?.[0]?.file_ids?.[0] ?? null,
												(err) => {
													console.error(err);
													toast.error(err.message);
													return null;
												}
											);
										}}
									/>
								</div>

								<TaskSheetSubtasks key={taskSheet["taskId"]} taskId={taskSheet["taskId"]} open={taskSheet["open"]} />
							</div>

							<Tabs defaultValue="comments" className={cn("min-h-75 flex-1", taskSheet.expanded && "mx-auto w-full max-w-5xl")}>
								<div className="bg-background sticky top-0 z-10 -ms-2.5 border-b px-6">
									<TabsList variant="line">
										<TabsTrigger value="comments">{t("common:comments")}</TabsTrigger>
										<TabsTrigger value="activity">{t("common:activity")}</TabsTrigger>
										<TabsTrigger value="files">{t("common:files")}</TabsTrigger>
									</TabsList>
								</div>

								<TabsContent value="comments" className="flex min-h-0 flex-1 flex-col">
									<TaskSheetComments
										associatedId={taskSheet["taskId"]}
										mentionableUsers={canUpdateTask ? undefined : (collaborators ?? [])}
										onMentionsAdded={() => {
											refetchCollaborators();
											refetchActivity();
										}}
									/>
								</TabsContent>

								<TabsContent value="activity" className="min-h-0 flex-1 px-6">
									{activity && (
										<TaskSheetActivity
											associatedId={taskSheet["associatedId"]}
											projectId={(task?.task_association_type === "task" ? task.inherited_associated_id : task?.task_association_associated_id) ?? undefined}
											activity={activity}
											onLoadMore={hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined}
											hasMore={hasNextPage}
										/>
									)}
								</TabsContent>

								<TabsContent value="files" className="min-h-0 flex-1 px-6 py-4 pt-2">
									<TaskSheetFiles taskId={taskSheet["taskId"]} />
								</TabsContent>
							</Tabs>
						</div>

						{!taskSheet.expanded && (
							<div className="flex items-center gap-2 border-t px-6 py-2">
								<p className="text-sm">{t("common:collaborators")}: </p>
								{collaborators && <TaskSheetCollaborators collaborators={collaborators} assigneeId={assignee?.user_id} onRemove={removeTaskCollaborator} />}

								<UserSelect tooltipText="tasks:add-collaborator" onChange={(user_id) => addTaskCollaborator(user_id)}>
									<Avatar className="h-8 w-8 cursor-pointer border border-dashed text-xs">
										<AvatarFallback className="bg-background-surface/20">
											<UserPlus size={14} />
										</AvatarFallback>
									</Avatar>
								</UserSelect>

								{!collaborators?.some((u) => u.user_id === auth.activeSession?.user_id) && (
									<Button onClick={() => addTaskCollaborator(auth.activeSession?.user_id!)} size="sm" variant="ghost" icon="handshake" className="ml-auto">
										{t("tasks:collaborate")}
									</Button>
								)}

								{collaborators?.some((u) => u.user_id === auth.activeSession?.user_id) && assignee?.user_id !== auth.activeSession?.user_id && (
									<Button onClick={() => removeTaskCollaborator(auth.activeSession?.user_id!)} size="sm" variant="ghost-muted" icon={LogOut} className="ml-auto">
										{t("tasks:leave-task")}
									</Button>
								)}
							</div>
						)}
					</div>

					{taskSheet.expanded && (
						<aside className="bg-background-surface/20 flex flex-col gap-6 border-t lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-t-0 lg:border-l">
							<div className="px-6 py-4">
								<TaskSheetDetails
									taskId={taskSheet["taskId"]}
									task={task}
									open={taskSheet["open"]}
									refetchActivity={refetchActivity}
									refetchCollaborators={refetchCollaborators}
								/>
							</div>

							<div className="mt-auto flex flex-col gap-1 border-t px-6 py-2">
								<p className="text-muted-foreground text-sm">{t("common:collaborators")}</p>

								<div className="flex items-center gap-2">
									{collaborators && <TaskSheetCollaborators collaborators={collaborators} assigneeId={assignee?.user_id} onRemove={removeTaskCollaborator} />}

									<UserSelect tooltipText="tasks:add-collaborator" onChange={(user_id) => addTaskCollaborator(user_id)}>
										<Avatar className="h-8 w-8 cursor-pointer border border-dashed text-xs">
											<AvatarFallback className="bg-background-surface/20">
												<UserPlus size={14} />
											</AvatarFallback>
										</Avatar>
									</UserSelect>
								</div>

								{!collaborators?.some((u) => u.user_id === auth.activeSession?.user_id) && (
									<Button onClick={() => addTaskCollaborator(auth.activeSession?.user_id!)} size="sm" variant="outline" icon="handshake">
										{t("tasks:collaborate")}
									</Button>
								)}

								{collaborators?.some((u) => u.user_id === auth.activeSession?.user_id) && assignee?.user_id !== auth.activeSession?.user_id && (
									<Button onClick={() => removeTaskCollaborator(auth.activeSession?.user_id!)} size="sm" variant="outline" icon={LogOut}>
										{t("tasks:leave-task")}
									</Button>
								)}
							</div>
						</aside>
					)}
				</div>
			</SheetContent>
		</Sheet>
	);
};
