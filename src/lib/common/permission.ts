// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { queryOptions } from "@tanstack/react-query";
import { fetchSingle } from "@fetch";
import { AuthContext } from "@/lib/common/auth";
import { Me, UserPermission } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";

/**
 * Checks whether any of the needed permissions is granted globally or scoped to
 * the given resource.
 */
export function permissionMatch(userPermissions: UserPermission[] | undefined, needsPermissions: string | string[]) {
	if (typeof needsPermissions === "string") needsPermissions = [needsPermissions];

	return userPermissions?.some((granted) => needsPermissions.includes(granted.permission)) ?? false;
}

/**
 * The current user, including their globally granted permissions.
 */
export const meQueryOptions = (auth: AuthContext) => {
	return queryOptions({
		queryKey: ["me"],
		queryFn: () => fetchSingle<Me>({ method: "GET", url: "/auth/me" }, auth),
		refetchInterval: 60 * 1000
	});
};

/**
 * The permissions of the current user, granted globally or scoped to the given
 * associated resource.
 */
export const mePermissionsQueryOptions = (associatedId: string | undefined, auth: AuthContext) => {
	return queryOptions({
		queryKey: ["me-permissions", associatedId],
		queryFn: () => fetchSingle<RowWithMeta<UserPermission>>({ method: "GET", url: "/auth/me/permissions", params: { associated_id: associatedId } }, auth)
	});
};
