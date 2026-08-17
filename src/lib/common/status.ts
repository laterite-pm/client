// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useCallback } from "react";
import { Status } from "@/lib/common/server/entity-types";
import { fetch } from "@fetch";
import { AuthContext, useAuth } from "@auth";
import { useQuery } from "@tanstack/react-query";
import { TaskAssociationType } from "./server/association-types";

export type StatusType = "project" | "task";

const fetchStatuses = async (statusType: StatusType, authContext: AuthContext, associationType?: string, associatedId?: string) => {
	return await fetch<Status>(
		{
			method: "GET",
			url: "/statuses",
			params: {
				status_type: statusType,
				association_type: associationType,
				associated_id: associatedId,
				columns: "status_id,status_name,status_color,status_icon,status_is_final",
				limit: 100
			}
		},
		authContext,
		{ showToastOnError: false }
	);
};

/**
 * Fetches the statuses of a type
 */
export function useStatus(type: StatusType, associationType?: TaskAssociationType, associatedId?: string) {
	const auth = useAuth();

	const { data: statuses } = useQuery({
		queryKey: ["statuses", type, associationType ?? null, associatedId ?? null],
		queryFn: () => fetchStatuses(type, auth, associationType, associatedId),
		enabled: !!associatedId,
		staleTime: 20_000
	});

	const getStatus = useCallback((statusId: string) => statuses?.find((s) => s.status_id === statusId), [statuses]);

	return { statuses: statuses ?? null, getStatus };
}
