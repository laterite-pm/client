// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { toast as sonnerToast } from "sonner";
import { TaskGroup } from "@/lib/common/tasks/groups";
import { taskGroupId } from "../groups";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { taskSectionsQueryKey } from "@/components/tasks/query";

interface NewTaskProps {
	title: string;

	/**
	 * The order position to insert the new task.
	 */
	position?: "start" | "end";
	sectionId?: string;
	associationType: "user" | "project";
}

export const useNewTask = (associatedId: string) => {
	const auth = useAuth();
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({ title, sectionId, associationType, position = "end" }: NewTaskProps) => {
			const queries = queryClient.getQueryCache().findAll({ queryKey: [...taskSectionsQueryKey, associatedId] });

			// Before actually sending the server request, render the new task element in the dom.
			const tempId = "new-" + Date.now();
			for (let q = 0; q < queries.length; q++) {
				queryClient.setQueryData(queries[q].queryKey, (sections: Array<TaskGroup>) => {
					return sections.map((section) => {
						if (taskGroupId(section) !== sectionId) return section;

						const updatedTasks = [...(section.tasks ?? [])];
						const newTaskObj: NonNullable<(typeof section)["tasks"]>[number] = {
							task_name: title,
							task_id: tempId,
							task_creator_id: auth.activeSession?.user_id,
							task_created: new Date().toISOString()
						};

						if (position === "start") {
							updatedTasks.unshift(newTaskObj);
						} else {
							updatedTasks.push(newTaskObj);
						}

						return {
							...section,
							tasks: updatedTasks
						};
					});
				});
			}

			const data = {
				task_name: title,
				associated_id: associatedId,
				section_id: sectionId === "main" ? undefined : sectionId,
				order_position: position,
				association_type: associationType
			};

			// Attempt inserting the new task into the database
			const r = await sendServerRequest<{ task_id: string }, any, typeof data>(
				{
					url: "/tasks/create",
					method: "POST",
					body: data
				},
				auth
			);

			return r.match(
				(r) => ({ response: r, tempId }),
				(err) => {
					const customError = new Error((err as Record<string, any>).message ?? "An error occurred");
					(customError as any).tempId = tempId; // Attach tempId to the error
					throw customError;
				}
			);
		},
		onSuccess: (d, { sectionId }) => {
			const queries = queryClient.getQueryCache().findAll({ queryKey: [...taskSectionsQueryKey, associatedId] });

			// Replace the temporary ID with the real task ID from the server
			const realTaskId: string | undefined = d.response?.data?.[0]?.task_id;

			if (typeof realTaskId === "undefined") throw "Invalid server response";

			for (let q = 0; q < queries.length; q++) {
				queryClient.setQueryData(queries[q].queryKey, (sections: Array<TaskGroup>) => {
					return sections.map((section) => {
						if (taskGroupId(section) !== sectionId) return section;

						return {
							...section,
							tasks: (section.tasks ?? []).map((task) => (task.task_id === d.tempId ? { ...task, task_id: realTaskId } : task))
						};
					});
				});
			}
		},
		onError: (err, { sectionId }) => {
			const queries = queryClient.getQueryCache().findAll({ queryKey: [...taskSectionsQueryKey, associatedId] });
			const tempId: string = (err as any).tempId;

			for (let q = 0; q < queries.length; q++) {
				queryClient.setQueryData(queries[q].queryKey, (sections: Array<TaskGroup>) => {
					return sections.map((section) => {
						if (taskGroupId(section) !== sectionId) return section;

						return {
							...section,
							tasks: (section.tasks ?? []).filter((task) => task.task_id !== tempId)
						};
					});
				});
			}

			sonnerToast.error((err as Record<string, any>).message ?? err);
		}
	});
};
