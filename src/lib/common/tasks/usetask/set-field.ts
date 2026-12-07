// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { Task } from "../../server/entity-types";

export const useSetTaskField = () => {
	const auth = useAuth();

	/** `value` matches the type of the field, null clears it. */
	return (fieldId: string, value: unknown, taskId: Task["task_id"], associatedId: string) => {
		return sendServerRequest(
			{
				url: `/tasks/${taskId}/set-field`,
				method: "PATCH",
				params: {
					field_id: fieldId,
					associated_id: associatedId
				},
				body: { value }
			},
			auth
		);
	};
};
