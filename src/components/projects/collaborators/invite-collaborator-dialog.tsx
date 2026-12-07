// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { toast } from "sonner";
import { UserPlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { UserSelect } from "@/components/ui/user-select";
import ProjectIcon from "@/components/projects/project-icon";
import { useAuth } from "@auth";
import { fetch as fetchList, sendServerRequest } from "@fetch";
import { Role } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

type InviteBody = {
	invite_association_type: "project";
	invite_associated_id: string;
	invite_user_ids: string[];
	invite_role_ids: string[];
};

export const InviteCollaboratorDialog: React.FC<{ projectId: string }> = ({ projectId }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [userIds, setUserIds] = useState<string[]>([]);
	const [selectedRoles, setSelectedRoles] = useState<Role[]>([]);
	const [comboboxOpen, setComboboxOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebouncedValue(search, { wait: 300 });

	const { data: roles, isFetching } = useQuery({
		queryKey: ["roles", "select", debouncedSearch, "project", projectId],
		queryFn: () =>
			fetchList<Role>(
				{
					method: "GET",
					url: "/roles",
					params: { role_name: debouncedSearch || undefined, role_association_type: "project", role_associated_id: projectId }
				},
				auth
			),
		enabled: comboboxOpen
	});

	const unselectedRoles = (roles ?? []).filter((role) => !selectedRoles.some((selected) => selected.role_id === role.role_id));

	const invite = useMutation({
		mutationFn: async () => {
			if (userIds.length === 0) return;

			const body: InviteBody = {
				invite_association_type: "project",
				invite_associated_id: projectId,
				invite_user_ids: userIds,
				invite_role_ids: selectedRoles.map((role) => role.role_id)
			};

			const r = await sendServerRequest<Record<string, unknown>, [], InviteBody>({ method: "POST", url: "/invites/create", body }, auth);

			return r.match(
				(d) => d,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			toast.success(t("projects:collaborators.invite.sent-toast"));
			queryClient.invalidateQueries({ queryKey: ["project-collaborators", "direct", projectId] });
			handleOpenChange(false);
		},
		onError: (err: LateriteServerResponse) => {
			if (err.error === "duplicate-association") {
				toast.error(t("projects:collaborators.invite.duplicate-toast"));
			} else if (err.error === "risk-blocked") {
				toast.error(t("common:error.risk-blocked"));
			} else {
				toast.error(err.message ?? t("projects:collaborators.invite.error-toast"));
			}
		}
	});

	const handleOpenChange = (value: boolean) => {
		setOpen(value);

		if (!value) {
			setUserIds([]);
			setSelectedRoles([]);
			setSearch("");
		}
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogTrigger render={<Button variant="outline" icon={UserPlus} />}>{t("projects:collaborators.invite.button")}</DialogTrigger>

			<DialogContent className="sm:max-w-100">
				<DialogHeader>
					<DialogTitle>{t("projects:collaborators.invite.title")}</DialogTitle>
					<DialogDescription>{t("projects:collaborators.invite.description")}</DialogDescription>
				</DialogHeader>

				<FieldGroup className="py-4">
					<Field>
						<FieldLabel>{t("projects:collaborators.invite.user-label")}</FieldLabel>
						<UserSelect multiple tooltipActive={false} onChange={(user_ids) => setUserIds(user_ids)} />
					</Field>

					<Field>
						<FieldLabel>{t("projects:collaborators.invite.role-label")}</FieldLabel>
						<Combobox
							items={unselectedRoles}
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
									setSelectedRoles([...selectedRoles, role]);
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
								<span className="text-muted-foreground truncate">{t("projects:collaborators.invite.role-placeholder")}</span>
							</ComboboxTrigger>
							<ComboboxContent className="p-0" align="start">
								<ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />
								{isFetching && <div className="text-muted-foreground px-2 py-20 text-sm">Searching...</div>}
								<ComboboxEmpty>{t("projects:collaborators.invite.no-roles-found")}</ComboboxEmpty>
								<ComboboxList>
									{unselectedRoles.map((role) => (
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

						{selectedRoles.length === 0 ? (
							<FieldDescription>{t("projects:collaborators.invite.no-role-description")}</FieldDescription>
						) : (
							<div className="divide-y rounded-md border">
								{selectedRoles.map((role) => (
									<div key={role.role_id} className="flex items-center justify-between py-1 pr-1 pl-3">
										<span className="truncate text-sm font-medium">{role.role_name}</span>
										<Button
											variant="ghost"
											size="icon-sm"
											icon={X}
											onClick={() => setSelectedRoles(selectedRoles.filter((selected) => selected.role_id !== role.role_id))}
										/>
									</div>
								))}
							</div>
						)}
					</Field>
				</FieldGroup>

				<DialogFooter>
					<Button variant="outline" onClick={() => handleOpenChange(false)}>
						{t("projects:collaborators.invite.cancel")}
					</Button>
					<Button onClick={() => invite.mutate()} disabled={userIds.length === 0 || invite.isPending} loading={invite.isPending}>
						{t("projects:collaborators.invite.send")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
