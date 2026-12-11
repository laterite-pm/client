// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslation } from "react-i18next";
import { toast as sonnerToast } from "sonner";
import { toast } from "../../toaster";
import { Task } from "@/lib/common/server/entity-types";
import { TaskGroup } from "@/lib/common/tasks/groups";
import { taskGroupId } from "../groups";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { taskSectionsQueryKey } from "@/components/tasks/query";
import { useRestoreTask } from "./restore";

export type TrashedCache = Record<
	number,
	{
		group_id: string;
		task: Partial<Task>;
		taskIndex: number;
	}
>;

/**
 * A React hook that provides functionality to trash a task.
 * Handles the trashing process, updates the UI, and provides a restore option.
 *
 * @param taskId - The ID of the task to trash
 * @returns A mutation function that trashes the task when called
 */
export const useTrashTask = (trashedTaskCache: React.MutableRefObject<TrashedCache>) => {
	const { t } = useTranslation(["task", "common"]);
	const auth = useAuth();
	const queryClient = useQueryClient();
	const restore = useRestoreTask(trashedTaskCache);

	return useMutation({
		mutationFn: async (taskId: string) => {
			const r = await sendServerRequest(
				{
					url: `/tasks/${taskId}/trash`,
					method: "PATCH"
				},
				auth
			);

			return r.match(
				(data) => data,
				(err) => {
					throw new Error(err.message || "Unable to trash task");
				}
			);
		},
		onSuccess: (_, taskId) => {
			const queries = queryClient.getQueryCache().findAll({ queryKey: taskSectionsQueryKey });

			// Update the data for each matching query
			for (let q = 0; q < queries.length; q++) {
				queryClient.setQueryData(queries[q].queryKey, (oldData: Array<TaskGroup>) => {
					for (let s = 0; s < oldData.length; s++) {
						const tasks = oldData[s].tasks ?? [];
						let taskIndex = tasks.findIndex((task) => task.task_id === taskId);

						if (taskIndex !== -1) {
							trashedTaskCache.current[q] = {
								group_id: taskGroupId(oldData[s]),
								task: tasks[taskIndex],
								taskIndex
							};
							break;
						}
					}

					return oldData.map((group) => ({
						...group,
						tasks: (group.tasks ?? []).filter((task) => task.task_id !== taskId)
					}));
				});
			}

			// Subtasks live in their own queries, and their parent shows a subtask count.
			queryClient.invalidateQueries({ queryKey: ["task-subtasks"] });
			queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });

			toast({
				message: t("tasks:trashed", { name: "" }),
				action: {
					label: t("common:restore"),
					onClick: () => restore.mutate(taskId)
				}
			});
		},
		onError: (err: Error) => {
			console.error(err);
			sonnerToast.error((err as Record<string, any>).message ?? err);
		}
	});
};
