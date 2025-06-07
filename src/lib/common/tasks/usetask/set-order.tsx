// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";

export interface SetTaskOrderProps {
	associatedId: string;
	newSectionId?: string | null;
	previousOrderKey?: string;
	nextOrderKey?: string;
}

type UpdateTaskData = {
	previous_order_key: string | undefined;
	next_order_key: string | undefined;
	associated_id: string;
	section_id?: string | null;
};

export const useSetTaskOrder = () => {
	const auth = useAuth();

	return (taskId: string, { associatedId, newSectionId, previousOrderKey, nextOrderKey }: SetTaskOrderProps) => {
		const data: UpdateTaskData = {
			associated_id: associatedId,
			previous_order_key: previousOrderKey,
			next_order_key: nextOrderKey,
			section_id: newSectionId
		};

		return sendServerRequest(
			{
				url: `/tasks/${taskId}/set-order`,
				method: "PATCH",
				body: data
			},
			auth
		);
	};
};
