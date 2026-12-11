// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Task } from "@/lib/common/server/entity-types";
import { useRef } from "react";
import { useUpdateTask } from "./usetask/update";
import { useRestoreTask } from "./usetask/restore";
import { useTrashTask } from "./usetask/trash";
import { SetTaskOrderProps, useSetTaskOrder } from "./usetask/set-order";
import { useAddTaskCollaborators } from "./usetask/add-collaborators";
import { useSetTaskStatus } from "./usetask/set-status";
import { useSetTaskDue } from "./usetask/set-due";
import { useSetTaskClosed } from "./usetask/set-closed";
import { useSetTaskField } from "./usetask/set-field";
type TrashedCache = Record<
	number,
	{
		group_id: string;
		task: Partial<Task>;
		taskIndex: number;
	}
>;

/**
 * A React hook that provides a collection of task management operations.
 * This hook combines functionality for updating, trashing, and restoring tasks
 * into a single interface, making it easier to manage task state changes.
 *
 * @param taskId - Optional ID of the task to manage. If not provided, taskId must be passed to each method call.
 * @returns An object containing functions for task management operations
 */
export const useTask = (taskId?: string) => {
	const trashedTaskCache = useRef<TrashedCache>({});
	const trash = useTrashTask(trashedTaskCache);
	const restore = useRestoreTask(trashedTaskCache);
	const update = useUpdateTask();
	const setOrder = useSetTaskOrder();
	const setStatus = useSetTaskStatus();
	const setDue = useSetTaskDue();
	const setClosed = useSetTaskClosed();
	const setField = useSetTaskField();
	const { addCollaborators, removeCollaborators, setAssignee } = useAddTaskCollaborators();

	return {
		trash: (fnTaskId?: string) => {
			if (typeof fnTaskId === "undefined" && taskId === "undefined") throw Error("A task ID has to be provided to trash a specific task");

			if (typeof fnTaskId !== "undefined") trash.mutate(fnTaskId);
			else trash.mutate(taskId!);
		},
		update: (data: Partial<Task>, id?: string) => {
			const finalTaskId = id ?? taskId;
			if (!finalTaskId) throw new Error("Task ID is required");
			return update(data, finalTaskId);
		},
		restore: (fnTaskId?: string) => {
			if (typeof fnTaskId === "undefined" && taskId === "undefined") throw Error("A task ID has to be provided to restore a specific task");

			if (typeof fnTaskId !== "undefined") restore.mutate(fnTaskId);
			else restore.mutate(taskId!);
		},
		setOrder: (props: Omit<SetTaskOrderProps, "taskId">, fnTaskId?: string) => {
			if (typeof fnTaskId === "undefined" && taskId === "undefined") throw Error("A task ID has to be provided to set the order for a specific task");

			if (typeof fnTaskId !== "undefined") return setOrder(fnTaskId, props);
			else return setOrder(taskId!, props);
		},
		setStatus: (statusId: string, associatedId: string, fnTaskId?: string) => {
			if (typeof fnTaskId === "undefined" && taskId === "undefined") throw Error("A task ID has to be provided to set the status for a specific task");
			if (typeof associatedId !== "string" || associatedId.length === 0) throw Error("An associated ID has to be provided to set the status of a task");

			if (typeof fnTaskId !== "undefined") return setStatus(statusId, fnTaskId, associatedId);
			else return setStatus(statusId, taskId!, associatedId);
		},
		setDue: ({ start, end }: { start: Date | undefined; end?: Date }, fnTaskId?: string) => {
			if (typeof fnTaskId === "undefined" && taskId === "undefined") throw Error("A task ID has to be provided to set the due date for a specific task");

			if (typeof fnTaskId !== "undefined") return setDue(start, end, fnTaskId);
			else return setDue(start, end, taskId!);
		},
		setClosed: (closed: boolean, fnTaskId?: string) => {
			if (typeof fnTaskId === "undefined" && taskId === "undefined") throw Error("A task ID has to be provided to close or reopen a specific task");

			if (typeof fnTaskId !== "undefined") return setClosed(closed, fnTaskId);
			else return setClosed(closed, taskId!);
		},
		setField: (fieldId: string, value: unknown, associatedId: string, id?: string) => {
			const finalTaskId = id ?? taskId;
			if (!finalTaskId) throw new Error("Task ID is required");
			return setField(fieldId, value, finalTaskId, associatedId);
		},
		addCollaborators: (user_ids: string[], id?: string) => {
			const finalTaskId = id ?? taskId;
			if (!finalTaskId) throw new Error("Task ID is required");
			return addCollaborators(user_ids, finalTaskId);
		},
		removeCollaborators: (user_ids: string[], id?: string) => {
			const finalTaskId = id ?? taskId;
			if (!finalTaskId) throw new Error("Task ID is required");
			return removeCollaborators(user_ids, finalTaskId);
		},
		setAssignee: (data: Parameters<typeof setAssignee>[0], id?: string) => {
			const finalTaskId = id ?? taskId;
			if (!finalTaskId) throw new Error("Task ID is required");
			return setAssignee(data, finalTaskId);
		}
	};
};
