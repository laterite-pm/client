// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { X } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { fetch as fetchList, sendServerRequest } from "@fetch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Role } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { UserRole } from ".";
import ProjectIcon from "@/components/projects/project-icon";

interface RolesTabProps {
	userId: string;
	associatedId?: string;
	associatedType?: Role["role_association_type"];
	userRoles: UserRole[];
	canEdit: boolean;
	onUnsavedChanges: (unsaved: boolean) => void;
	onSaved: () => void;
}

export const RolesTab: React.FC<RolesTabProps> = ({ userId, associatedId, associatedType, userRoles, canEdit, onUnsavedChanges, onSaved }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [comboboxOpen, setComboboxOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebouncedValue(search, { wait: 300 });
	const [selectedRoles, setSelectedRoles] = useState(userRoles);

	const { data: roles, isFetching } = useQuery({
		queryKey: ["roles", "select", debouncedSearch, associatedType, associatedId],
		queryFn: () =>
			fetchList<Role>(
				{
					method: "GET",
					url: "/roles",
					params: { role_name: debouncedSearch || undefined, role_association_type: associatedType, role_associated_id: associatedId }
				},
				auth
			),
		enabled: comboboxOpen
	});

	const unassignedRoles = (roles ?? []).filter((role) => !selectedRoles.some((selected) => selected.role_id === role.role_id));
	const rolesChanged =
		selectedRoles.length !== userRoles.length ||
		selectedRoles.some((selected) => !userRoles.some((current) => current.role_id === selected.role_id && current.role_associated_id === selected.role_associated_id));

	useEffect(() => {
		onUnsavedChanges(rolesChanged);
		return () => onUnsavedChanges(false);
	}, [rolesChanged, onUnsavedChanges]);

	const saveRoles = useMutation({
		mutationFn: async () => {
			const response = await sendServerRequest(
				{
					method: "PUT",
					url: `/users/${userId}/roles`,
					params: { associated_id: associatedId, global: associatedId === undefined },
					body: selectedRoles.map((role) => ({ role_id: role.role_id, role_associated_id: role.role_associated_id }))
				},
				auth
			);
			if (response.isErr()) {
				throw response.error;
			}
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["user-roles", userId] });
			toast.success(t("users:dialog.save-success"));
			onSaved();
		},
		onError: (error: LateriteServerResponse) => {
			toast.error(error.message ?? t("users:dialog.save-error"));
		}
	});

	return (
		<>
			<div className="min-h-0 flex-1 space-y-4 overflow-y-auto">
				{canEdit && (
					<Combobox
						items={unassignedRoles}
						value={null}
						open={comboboxOpen}
						inputValue={search}
						filter={null}
						itemToStringLabel={(role: Role) => role.role_name}
						isItemEqualToValue={(item, value) => item.role_id === value.role_id}
						onOpenChange={(isOpen) => {
							setComboboxOpen(isOpen);
							if (!isOpen) {
								setSearch("");
							}
						}}
						onValueChange={(role) => {
							if (role) {
								setSelectedRoles([...selectedRoles, { role_id: role.role_id, role_name: role.role_name, role_associated_id: associatedId ?? null }]);
							}
							setComboboxOpen(false);
							setSearch("");
						}}
						onInputValueChange={(value, { reason }) => {
							setSearch(value);
							if (reason !== "item-press") {
								setComboboxOpen(true);
							}
						}}
					>
						<ComboboxTrigger>
							<span className="text-muted-foreground truncate">{t("users:dialog.roles-placeholder")}</span>
						</ComboboxTrigger>
						<ComboboxContent className="p-0" align="start">
							<ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />
							{isFetching && <div className="text-muted-foreground px-2 py-20 text-sm">Searching...</div>}
							<ComboboxEmpty>{t("users:dialog.no-roles")}</ComboboxEmpty>
							<ComboboxList>
								{unassignedRoles.map((role) => (
									<ComboboxItem key={role.role_id} value={role}>
										<span className="text-sm">{role.role_name}</span>
										{role.project_name && (
											<span className="text-foreground-muted flex items-center gap-1.5 text-xs">
												{t("roles:only-in-project")}
												<Badge variant="gray" size="sm" className="pl-0.5">
													<ProjectIcon size="small" icon={role.project_icon ?? undefined} color={role.project_color ?? undefined} />
													{role.project_name}
												</Badge>
											</span>
										)}
									</ComboboxItem>
								))}
							</ComboboxList>
						</ComboboxContent>
					</Combobox>
				)}

				{selectedRoles.length === 0 ? (
					<div className="text-muted-foreground flex h-24 items-center justify-center text-sm">{t("users:dialog.roles-empty")}</div>
				) : (
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Name</TableHead>
								{canEdit && <TableHead className="w-10" />}
							</TableRow>
						</TableHeader>
						<TableBody>
							{selectedRoles.map((role) => (
								<TableRow key={role.role_id}>
									<TableCell>
										<span className="font-medium">{role.role_name}</span>
									</TableCell>
									{canEdit && (
										<TableCell>
											<Button
												variant="ghost"
												size="icon-sm"
												icon={X}
												onClick={() => setSelectedRoles(selectedRoles.filter((selected) => selected.role_id !== role.role_id))}
											/>
										</TableCell>
									)}
								</TableRow>
							))}
						</TableBody>
					</Table>
				)}
			</div>

			{canEdit && rolesChanged && (
				<DialogFooter className="mt-4">
					<Button onClick={() => saveRoles.mutate()} loading={saveRoles.isPending} disabled={saveRoles.isPending}>
						{t("users:dialog.save")}
					</Button>
				</DialogFooter>
			)}
		</>
	);
};
