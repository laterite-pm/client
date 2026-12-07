// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { ReactElement, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { fetchSingle, sendServerRequest } from "@fetch";
import { PermissionsSelect } from "@/components/permissions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Role } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

type RoleBody = {
	role_name?: string;
	role_association_type?: Role["role_association_type"];
	role_associated_id?: string | null;
	permissions?: string[];
};

interface RoleDialogProps {
	role?: Role;
	associatedType?: Role["role_association_type"];
	associatedId?: string;
	trigger: ReactElement;
}

export function RoleDialog({ role, associatedType: fixedAssociationType, associatedId, trigger }: RoleDialogProps) {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [name, setName] = useState(role?.role_name ?? "");
	const [associationType, setAssociationType] = useState<Role["role_association_type"]>(role?.role_association_type ?? fixedAssociationType ?? null);
	const [roleAssociatedId, setRoleAssociatedId] = useState<string | null>(role ? role.role_associated_id : (associatedId ?? null));
	const [selectedPermissions, setSelectedPermissions] = useState<string[] | null>(null);

	const { data: rolePermissions, isSuccess: permissionsLoaded } = useQuery({
		queryKey: ["role-permissions", role?.role_id],
		queryFn: () => fetchSingle<RowWithMeta<string>>({ method: "GET", url: "/roles/permissions", params: { role_id: role?.role_id, associated_id: associatedId } }, auth),
		enabled: open && role !== undefined
	});

	const trimmedName = name.trim();
	const currentPermissions = rolePermissions?.data ?? [];
	const permissionsChanged =
		selectedPermissions !== null &&
		(selectedPermissions.some((permission) => !currentPermissions.includes(permission)) || currentPermissions.some((permission) => !selectedPermissions.includes(permission)));
	const hasChanges =
		role !== undefined &&
		trimmedName.length > 0 &&
		(trimmedName !== role.role_name || associationType !== role.role_association_type || roleAssociatedId !== role.role_associated_id || permissionsChanged);

	const saveRole = useMutation({
		mutationFn: async () => {
			let body: RoleBody;
			if (role) {
				body = {};
				if (trimmedName !== role.role_name) {
					body.role_name = trimmedName;
				}
				if (associationType !== role.role_association_type) {
					body.role_association_type = associationType;
				}
				if (roleAssociatedId !== role.role_associated_id) {
					body.role_associated_id = roleAssociatedId;
				}
				if (permissionsChanged && selectedPermissions !== null) {
					body.permissions = selectedPermissions;
				}
			} else {
				body = {
					role_name: trimmedName,
					role_association_type: associationType,
					role_associated_id: roleAssociatedId,
					permissions: selectedPermissions ?? []
				};
			}

			const response = await sendServerRequest<Record<string, unknown>, [], RoleBody>(
				{ method: role ? "PUT" : "POST", url: role ? `/roles/${role.role_id}/update` : "/roles/create", body },
				auth
			);

			return response.match(
				(data) => data,
				(error) => {
					throw error;
				}
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["roles"] });
			if (role) {
				queryClient.invalidateQueries({ queryKey: ["role-permissions", role.role_id] });
			}
			toast.success(role ? t("roles:dialog.update-success") : t("roles:dialog.create-success"));
			setOpen(false);
		},
		onError: (error: LateriteServerResponse) => {
			toast.error(error.message ?? (role ? t("roles:dialog.update-error") : t("roles:dialog.create-error")));
		}
	});

	function handleOpenChange(isOpen: boolean) {
		setOpen(isOpen);
		if (isOpen) {
			setName(role?.role_name ?? "");
			setAssociationType(role?.role_association_type ?? fixedAssociationType ?? null);
			setRoleAssociatedId(role ? role.role_associated_id : (associatedId ?? null));
			setSelectedPermissions(null);
		}
	}

	function submit() {
		if (!trimmedName || saveRole.isPending) {
			return;
		}
		saveRole.mutate();
	}

	const inputIdPrefix = role ? `role-${role.role_id}` : "create-role";
	const showPermissionsSelect = role === undefined || permissionsLoaded;

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogTrigger render={trigger} />
			<DialogContent className="sm:max-w-4xl">
				<DialogHeader>
					<DialogTitle>{role ? t("roles:dialog.manage-title") : t("roles:dialog.create-title")}</DialogTitle>
					<DialogDescription>{role ? t("roles:dialog.manage-description") : t("roles:dialog.create-description")}</DialogDescription>
				</DialogHeader>

				<FieldGroup className="flex flex-row items-center gap-2">
					<Field>
						<FieldLabel htmlFor={`${inputIdPrefix}-name`}>{t("common:name")}</FieldLabel>
						<Input
							id={`${inputIdPrefix}-name`}
							autoFocus={role === undefined}
							value={name}
							onChange={(event) => setName(event.target.value)}
							placeholder={t("roles:dialog.name-placeholder")}
							onKeyDown={(event) => {
								if (role === undefined && event.key === "Enter") {
									event.preventDefault();
									submit();
								}
							}}
						/>
					</Field>

					{fixedAssociationType === undefined && (
						<Field>
							<FieldLabel htmlFor={`${inputIdPrefix}-association-type`}>{t("roles:association-type")}</FieldLabel>
							<Select
								value={associationType ?? "global"}
								onValueChange={(value) => setAssociationType(value === "project" || value === "task" ? value : null)}
								disabled={saveRole.isPending}
							>
								<SelectTrigger id={`${inputIdPrefix}-association-type`}>
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="global">{t("roles:association-types.global")}</SelectItem>
									<SelectItem value="project">{t("roles:association-types.project")}</SelectItem>
									<SelectItem value="task">{t("roles:association-types.task")}</SelectItem>
								</SelectContent>
							</Select>
						</Field>
					)}
				</FieldGroup>

				{/* To make global roles the user should have the permission to do so */}
				{!role && auth.hasPermission("roles:update") && fixedAssociationType === "project" && associatedId !== undefined && (
					<Field orientation="horizontal">
						<Checkbox
							id={`${inputIdPrefix}-all-projects`}
							checked={roleAssociatedId === null}
							onCheckedChange={(checked) => setRoleAssociatedId(checked === true ? null : associatedId)}
							disabled={saveRole.isPending}
						/>
						<FieldContent>
							<FieldLabel htmlFor={`${inputIdPrefix}-all-projects`}>{t("roles:dialog.all-projects-label")}</FieldLabel>
							<FieldDescription>{t("roles:dialog.all-projects-description")}</FieldDescription>
						</FieldContent>
					</Field>
				)}

				{showPermissionsSelect && (
					<PermissionsSelect
						scope={associationType === null ? "global" : "project"}
						defaultSelectedPermissions={rolePermissions?.data}
						onValueChange={setSelectedPermissions}
					/>
				)}

				{role === undefined && (
					<DialogFooter>
						<Button variant="outline" onClick={() => setOpen(false)}>
							{t("common:cancel")}
						</Button>
						<Button onClick={submit} disabled={!trimmedName || saveRole.isPending} loading={saveRole.isPending}>
							{t("common:create")}
						</Button>
					</DialogFooter>
				)}

				{role !== undefined && hasChanges && (
					<DialogFooter>
						<Button onClick={submit} disabled={saveRole.isPending} loading={saveRole.isPending}>
							{t("common:save-changes")}
						</Button>
					</DialogFooter>
				)}
			</DialogContent>
		</Dialog>
	);
}
