// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useInfiniteQuery } from "@tanstack/react-query";
import { fetch } from "@fetch";
import { useAuth, AuthContext } from "@auth";
import { Activity } from "@/lib/common/server/entity-types";
import { useMemo } from "react";

const PAGE_SIZE = 25;

const fetchActivity = async (entity: Activity["log_entity"], authContext: AuthContext, offset: number, entityId?: Activity["log_user_id"]) => {
	if (typeof entityId === "undefined") return null;

	return await fetch<Activity>(
		{
			method: "GET",
			url: "/activity",
			params: {
				entity,
				entity_id: entityId,
				columns: ["log_id", "log_meta", "log_action", "log_date", "log_user_id"],
				order_by: ["log_date", "log_id"],
				order: "desc",
				limit: PAGE_SIZE,
				offset
			}
		},
		authContext,
		{ showToastOnError: false }
	);
};

interface UseActivityProps {
	entity: Activity["log_entity"];
	entityId?: Activity["log_entity_id"];
	enabled: boolean;
}

export const useActivity = ({ entity, entityId, enabled = false }: UseActivityProps) => {
	const auth = useAuth();
	const queryKey = useMemo(() => ["activity", entityId], [entityId]);

	const { data, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
		queryKey,
		queryFn: ({ pageParam }) => fetchActivity(entity, auth, pageParam, entityId),
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => {
			if (!lastPage || lastPage.length < PAGE_SIZE) return undefined;
			return lastPageParam + PAGE_SIZE;
		},
		enabled: enabled
	});

	const activity = useMemo(() => data?.pages.flatMap((page) => page ?? []), [data]);

	return { activity, refetch, fetchNextPage, hasNextPage, isFetchingNextPage };
};
