// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { PermissionsScope, PermissionsSelect } from "@/components/permissions";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { UserPermission } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { cn } from "@/lib/common/utils";

interface PermissionTabProps {
	userId: string;
	scope?: PermissionsScope;
	associatedId?: string;
	permissions: UserPermission[];
	canEdit: boolean;
	onUnsavedChanges: (unsaved: boolean) => void;
	onSaved: () => void;
}

export const PermissionsTab: React.FC<PermissionTabProps> = ({ userId, scope, associatedId, permissions: grants, canEdit, onUnsavedChanges, onSaved }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();

	// Grants that come from a role are inherited. With an associated id, global grants are inherited
	// too. Inherited grants are shown as locked and left out of the editable set so they are never revoked.
	const inheritedPermissions = grants
		.filter((granted) => granted.role_id !== undefined || (associatedId !== undefined && granted.resource_id === undefined))
		.map((granted) => granted.permission);
	const permissions = grants.filter((granted) => !inheritedPermissions.includes(granted.permission)).map((granted) => granted.permission);
	const [selectedPermissions, setSelectedPermissions] = useState(permissions);

	const grantedPermissions = selectedPermissions.filter((permission) => !permissions.includes(permission));
	const revokedPermissions = permissions.filter((permission) => !selectedPermissions.includes(permission));
	const permissionsChanged = grantedPermissions.length > 0 || revokedPermissions.length > 0;

	useEffect(() => {
		onUnsavedChanges(permissionsChanged);
		return () => onUnsavedChanges(false);
	}, [permissionsChanged, onUnsavedChanges]);

	const savePermissions = useMutation({
		mutationFn: async () => {
			if (grantedPermissions.length > 0) {
				const response = await sendServerRequest(
					{
						method: "POST",
						url: `/users/${userId}/permissions/grant`,
						params: { associated_id: associatedId },
						body: grantedPermissions.map((permission) => ({ permission, resource_id: null }))
					},
					auth
				);
				if (response.isErr()) {
					throw response.error;
				}
			}

			if (revokedPermissions.length > 0) {
				const response = await sendServerRequest(
					{
						method: "POST",
						url: `/users/${userId}/permissions/revoke`,
						params: { associated_id: associatedId },
						body: revokedPermissions.map((permission) => ({ permission, resource_id: null }))
					},
					auth
				);
				if (response.isErr()) {
					throw response.error;
				}
			}
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["permissions", userId] });
			toast.success(t("users:dialog.save-success"));
			onSaved();
		},
		onError: (error: LateriteServerResponse) => {
			toast.error(error.message ?? t("users:dialog.save-error"));
		}
	});

	return (
		<>
			<div className={cn("min-h-0 flex-1 overflow-y-auto", !canEdit && "pointer-events-none")}>
				<PermissionsSelect scope={scope} defaultSelectedPermissions={permissions} lockedPermissions={inheritedPermissions} onValueChange={setSelectedPermissions} />
			</div>

			{canEdit && permissionsChanged && (
				<DialogFooter className="mt-4">
					<Button onClick={() => savePermissions.mutate()} loading={savePermissions.isPending} disabled={savePermissions.isPending}>
						{t("users:dialog.save")}
					</Button>
				</DialogFooter>
			)}
		</>
	);
};
