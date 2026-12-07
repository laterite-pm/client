// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { Task } from "../../server/entity-types";

export const useSetTaskStatus = () => {
	const auth = useAuth();

	return (statusId: string, taskId: Task["task_id"], associatedId: string) => {
		return sendServerRequest(
			{
				url: `/tasks/${taskId}/set-status`,
				method: "PATCH",
				params: {
					status_id: statusId,
					associated_id: associatedId
				}
			},
			auth
		);
	};
};
