// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslation } from "react-i18next";
import { toast as sonnerToast } from "sonner";
import { toast } from "../../toaster";
import { TaskGroup } from "@/lib/common/tasks/groups";
import { taskGroupId } from "../groups";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { taskSectionsQueryKey } from "@/components/tasks/query";
import { TrashedCache } from "./trash";

/**
 * A React hook that provides functionality to restore a previously trashed task.
 * Handles the restoration process and updates the UI accordingly.
 *
 * @param taskId - The ID of the task to restore
 * @param trashedTaskCache - A reference to the cache containing trashed task data
 * @returns A mutation function that restores the task when called
 */
export const useRestoreTask = (trashedTaskCache: React.MutableRefObject<TrashedCache>) => {
	const { t } = useTranslation(["task", "common"]);
	const auth = useAuth();
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (taskId: string) => {
			const r = await sendServerRequest(
				{
					url: `/tasks/${taskId}/restore`,
					method: "PATCH"
				},
				auth
			);

			return r.match(
				(data) => data,
				(err) => {
					throw new Error(err.message || "Unable to restore task");
				}
			);
		},
		onSuccess: () => {
			const queries = queryClient.getQueryCache().findAll({ queryKey: taskSectionsQueryKey });

			for (let q = 0; q < queries.length; q++) {
				queryClient.setQueryData(queries[q].queryKey, (oldData: Array<TaskGroup>) => {
					const taskToRestore = trashedTaskCache.current[q];

					if (taskToRestore) {
						return oldData.map((group) => {
							if (taskGroupId(group) === taskToRestore.group_id) {
								const tasks = group.tasks ?? [];
								return {
									...group,
									tasks: [...tasks.slice(0, taskToRestore.taskIndex), taskToRestore.task, ...tasks.slice(taskToRestore.taskIndex)]
								};
							}
							return group;
						});
					}
					return oldData;
				});
			}

			queryClient.invalidateQueries({ queryKey: ["task-subtasks"] });
			queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });

			toast({ message: t("tasks:restored", { name: "" }) });
		},
		onError: (err: Error) => {
			console.error(err);
			sonnerToast.error((err as Record<string, any>).message ?? err);
		}
	});
};
