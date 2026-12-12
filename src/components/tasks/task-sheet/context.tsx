// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createContext, useCallback, useContext, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { AuthContext, useAuth } from "@auth";
import { fetch, fetchSingle, sendServerRequest } from "@fetch";
import { useGlobalDialog } from "@/context/dialog";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";
import { Activity, Project, Status, Task, User } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { query } from "@/lib/common/server/queryv2";
import { useTask } from "@/lib/common/tasks/usetask";
import { useActivity } from "@/lib/common/useactivity";
import { taskSectionsQueryKey } from "../query";

export type TaskCollaborator = User & { inherited?: boolean };

export interface TaskSheetPermissions {
	update: boolean;
	setStatus: boolean;
	create: boolean;
	delete: boolean;
	comment: boolean;
	readFields: boolean;
	createFiles: boolean;
}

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

	return await fetch<TaskCollaborator>(
		{
			method: "GET",
			url: `/tasks/${taskId}/collaborators`,
			params: { columns: ["first_name", "last_name", "user_id", "email"] }
		},
		authContext,
		{ showToastOnError: false }
	);
};

const fetchAssignee = async (taskId: string | undefined, authContext: AuthContext) => {
	if (typeof taskId === "undefined") return null;

	return await fetchSingle<User>(
		{
			method: "POST",
			url: `/tasks/${taskId}/assignee/query`,
			body: query().setColumns(["user_id", "first_name", "last_name"])
		},
		authContext,
		{
			showToastOnError: false,
			throwOnError: false
		}
	);
};

interface TaskSheetContextValue {
	taskId: string | undefined;
	associatedId: string | undefined;
	open: boolean;
	task: Awaited<ReturnType<typeof fetchTask>> | undefined;
	error: LateriteServerResponse | null;
	collaborators: TaskCollaborator[] | null | undefined;
	assignee: User | null | undefined;
	isCollaborator: boolean;
	isDirectCollaborator: boolean;
	permissions: TaskSheetPermissions;
	mentionableUsers: TaskCollaborator[] | undefined;
	activity: Activity[] | undefined;
	hasMoreActivity: boolean;
	isFetchingMoreActivity: boolean;
	fetchMoreActivity: () => void;
	refetchCollaborators: () => void;
	refetchAssignee: () => void;
	refetchActivity: () => void;
	updateTask: (column: keyof Task, value: string | number) => Promise<void>;
	addTaskCollaborator: (userId: string) => Promise<void>;
	removeTaskCollaborator: (userId: string) => Promise<void>;
}

const TaskSheetContext = createContext<TaskSheetContextValue | null>(null);

export const TaskSheetProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { t } = useTranslation(["task", "common"]);
	const { update, addCollaborators, removeCollaborators } = useTask();
	const { closeTaskSheet, taskSheet } = useGlobalDialog();

	const taskId = taskSheet["taskId"];
	const associatedId = taskSheet["associatedId"];
	const open = taskSheet["open"];

	const {
		data: task,
		refetch: refetchTask,
		error
	} = useQuery<Awaited<ReturnType<typeof fetchTask>>, LateriteServerResponse>({
		queryKey: ["task", taskId, associatedId],
		// Assignee associations have no status, without an associated ID the server returns the first project association.
		queryFn: () => fetchTask(taskId, taskSheet["associationType"] === "assignee" ? undefined : associatedId, auth),
		enabled: open,
		retry: (count, err) => err.error !== "insufficient-permissions" && count < 3
	});

	const { data: collaborators, refetch: refetchCollaboratorsQuery } = useQuery({
		queryKey: ["task-collaborators", taskId],
		queryFn: () => fetchCollaborators(taskId, auth),
		enabled: open
	});

	const { data: assignee, refetch: refetchAssigneeQuery } = useQuery({
		queryKey: ["task-assignee", taskId],
		queryFn: () => fetchAssignee(taskId, auth),
		enabled: open
	});

	const { data: taskPermissions } = useQuery({
		...mePermissionsQueryOptions(taskId, auth),
		enabled: open && !!taskId
	});

	const {
		activity,
		refetch: refetchActivity,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage
	} = useActivity({
		entity: "task",
		entityId: taskId,
		enabled: open
	});

	const currentCollaborator = collaborators?.find((u) => u.user_id === auth.activeSession?.user_id);
	const isCollaborator = !!currentCollaborator;
	const isDirectCollaborator = isCollaborator && !currentCollaborator.inherited;

	const permissions = useMemo<TaskSheetPermissions>(
		() => ({
			update: permissionMatch(taskPermissions?.data, "tasks:update"),
			setStatus: permissionMatch(taskPermissions?.data, ["tasks:update", "tasks:set-status"]),
			create: permissionMatch(taskPermissions?.data, "tasks:create"),
			delete: permissionMatch(taskPermissions?.data, "tasks:delete"),
			comment: permissionMatch(taskPermissions?.data, "tasks:comment"),
			readFields: permissionMatch(taskPermissions?.data, "fields:read"),
			createFiles: permissionMatch(taskPermissions?.data, "files:create")
		}),
		[taskPermissions?.data]
	);

	const mentionableUsers = useMemo(
		() => (permissions.update ? undefined : (collaborators ?? [])),
		[permissions.update, collaborators]
	);

	const refetchCollaborators = useCallback(() => {
		void refetchCollaboratorsQuery();
	}, [refetchCollaboratorsQuery]);

	const refetchAssignee = useCallback(() => {
		void refetchAssigneeQuery();
	}, [refetchAssigneeQuery]);

	const fetchMoreActivity = useCallback(() => {
		if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
	}, [hasNextPage, isFetchingNextPage, fetchNextPage]);

	const updateTask = useCallback(
		async (column: keyof Task, value: string | number) => {
			if (typeof taskId === "undefined") {
				console.error("Task ID is undefined");
				toast.error("Error while updating task");
				return;
			}

			const r = await update({ [column]: value }, taskId);

			r.match(
				async (r) => {
					if (r.status === 204) {
						await refetchTask();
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
		[taskId, update, refetchTask, refetchActivity, refetchCollaborators, queryClient]
	);

	const addTaskCollaborator = useCallback(
		async (userId: string) => {
			const r = await addCollaborators([userId], taskId);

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
		[taskId, addCollaborators, refetchCollaborators, refetchActivity]
	);

	const removeTaskCollaborator = useCallback(
		async (userId: string) => {
			const r = await removeCollaborators([userId], taskId);

			r.match(
				async (_) => {
					if (userId !== auth.activeSession?.user_id) {
						refetchCollaborators();
						refetchActivity();
						return;
					}

					queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });

					// Leaving takes away your access when the task is not in a project you can see.
					const refetched = await refetchTask();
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
		[taskId, removeCollaborators, auth.activeSession?.user_id, queryClient, refetchTask, closeTaskSheet, refetchCollaborators, refetchActivity, t]
	);

	const value = useMemo<TaskSheetContextValue>(
		() => ({
			taskId,
			associatedId,
			open,
			task,
			error,
			collaborators,
			assignee,
			isCollaborator,
			isDirectCollaborator,
			permissions,
			mentionableUsers,
			activity,
			hasMoreActivity: hasNextPage,
			isFetchingMoreActivity: isFetchingNextPage,
			fetchMoreActivity,
			refetchCollaborators,
			refetchAssignee,
			refetchActivity,
			updateTask,
			addTaskCollaborator,
			removeTaskCollaborator
		}),
		[
			taskId,
			associatedId,
			open,
			task,
			error,
			collaborators,
			assignee,
			isCollaborator,
			isDirectCollaborator,
			permissions,
			mentionableUsers,
			activity,
			hasNextPage,
			isFetchingNextPage,
			fetchMoreActivity,
			refetchCollaborators,
			refetchAssignee,
			refetchActivity,
			updateTask,
			addTaskCollaborator,
			removeTaskCollaborator
		]
	);

	return <TaskSheetContext.Provider value={value}>{children}</TaskSheetContext.Provider>;
};

export const useTaskSheet = () => {
	const taskSheet = useContext(TaskSheetContext);
	if (!taskSheet) throw new Error("useTaskSheet has to be used inside a TaskSheetProvider");
	return taskSheet;
};
