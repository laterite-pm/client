// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Task } from "../../server/entity-types";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";

/**
 * A React hook that provides functionality to update task properties.
 * Makes a POST request to update specific columns of a task.
 *
 * @param taskId - The ID of the task to update
 * @returns A function that accepts partial task data and updates the task
 */
export const useUpdateTask = () => {
	const auth = useAuth();

	return (data: Partial<Task>, taskId: string) => {
		return sendServerRequest<Task, [], Partial<Task>>(
			{
				url: `/tasks/${taskId}/update`,
				method: "PUT",
				body: data
			},
			auth
		);
	};
};
