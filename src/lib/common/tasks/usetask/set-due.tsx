// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { Task } from "../../server/entity-types";

export const useSetTaskDue = () => {
	const auth = useAuth();

	return (start: Date | undefined, end: Date | undefined, taskId: Task["task_id"]) => {
		return sendServerRequest(
			{
				url: `/tasks/${taskId}/set-due`,
				method: "PATCH",
				body: {
					task_due_start: start,
					task_due_end: end
				}
			},
			auth
		);
	};
};
