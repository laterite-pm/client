// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Task } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";

/**
 * A React hook that provides functionality to update task properties.
 * Makes a POST request to update specific columns of a task.
 *
 * @param taskId - The ID of the task to update
 * @returns A function that accepts partial task data and updates the task
 */
export const useAddTaskCollaborators = () => {
	const auth = useAuth();

	const addCollaborators = (users: string[], taskId: string) => {
		return sendServerRequest<Task, [], { user_ids: string[] }>(
			{
				url: `/tasks/${taskId}/collaborators/create`,
				method: "POST",
				body: {
					user_ids: users
				}
			},
			auth
		);
	};

	const removeCollaborators = (users: string[], taskId: string) => {
		return sendServerRequest<Task, [], { user_ids: string[] }>(
			{
				url: `/tasks/${taskId}/collaborators`,
				method: "DELETE",
				body: {
					user_ids: users
				}
			},
			auth
		);
	};

	const setAssignee = (userId: string, taskId: string) => {
		return sendServerRequest<Record<string, any>, [], { user_id: string }>(
			{
				url: `/tasks/${taskId}/assignee/set`,
				method: "POST",
				body: {
					user_id: userId
				}
			},
			auth
		);
	};

	return { addCollaborators, removeCollaborators, setAssignee };
};
