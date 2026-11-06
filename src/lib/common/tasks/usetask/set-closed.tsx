// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { Task } from "../../server/entity-types";

export const useSetTaskClosed = () => {
	const auth = useAuth();

	return (closed: boolean, taskId: Task["task_id"]) => {
		return sendServerRequest(
			{
				url: `/tasks/${taskId}/${closed ? "close" : "unclose"}`,
				method: "PATCH"
			},
			auth
		);
	};
};
