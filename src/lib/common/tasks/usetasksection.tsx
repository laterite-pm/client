// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";

interface SetTaskSectionOrderProps {
	previousOrderKey: string | undefined;
	nextOrderKey: string | undefined;
}

interface SetTaskSectionOrderData {
	previous_order_key: string | undefined;
	next_order_key: string | undefined;
}

interface CreateTaskSectionData {
	sectionName: string;
	associatedId: string;
	previousOrderKey?: string;
	nextOrderKey?: string;
}

/**
 * A React hook that provides functionality to update task section properties.
 *
 * @returns An object containing the update and setOrder functions
 */
export const useTaskSection = () => {
	const auth = useAuth();

	interface UpdateTaskProps {
		data: Partial<TaskSection>;
		sectionId?: string;
	}

	const update = (sectionId: string, { data }: UpdateTaskProps) => {
		return sendServerRequest(
			{
				url: `/tasks/sections/${sectionId}/update`,
				method: "PUT",
				body: data
			},
			auth
		);
	};

	interface SetTaskSectionOrderPropsWithId extends SetTaskSectionOrderProps {
		sectionId?: string;
	}

	const setOrder = (sectionId: string, { previousOrderKey, nextOrderKey }: SetTaskSectionOrderPropsWithId) => {
		const data: SetTaskSectionOrderData = {
			previous_order_key: previousOrderKey,
			next_order_key: nextOrderKey
		};

		return sendServerRequest(
			{
				url: `/tasks/sections/${sectionId}/set-order`,
				method: "PATCH",
				body: data
			},
			auth
		);
	};

	const create = ({ sectionName, associatedId, previousOrderKey, nextOrderKey }: CreateTaskSectionData) => {
		return sendServerRequest(
			{
				url: `/tasks/sections/create`,
				method: "POST",
				body: {
					section_name: sectionName,
					section_associated_id: associatedId,
					previous_order_key: previousOrderKey,
					next_order_key: nextOrderKey
				}
			},
			auth
		);
	};

	return { update, setOrder, create };
};
