// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { toast } from "sonner";
import { UserPlus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { useAuth } from "@auth";
import { fetch as fetchList, sendServerRequest } from "@fetch";
import { Role } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

type InviteBody = {
	email: string;
	role_ids: string[];
};

export const InviteUserDialog: React.FC = () => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const emailId = useId();
	const [open, setOpen] = useState(false);
	const [email, setEmail] = useState("");
	const [selectedRoles, setSelectedRoles] = useState<Role[]>([]);
	const [comboboxOpen, setComboboxOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebouncedValue(search, { wait: 300 });
	const canAssignRoles = auth.hasPermission("users:grant-permissions") && auth.hasPermission("roles:read");

	const { data: roles, isFetching, isError } = useQuery({
		queryKey: ["roles", "select", debouncedSearch, "global"],
		queryFn: () =>
			fetchList<Role>(
				{
					method: "GET",
					url: "/roles",
					params: { role_name: debouncedSearch || undefined }
				},
				auth
			),
		enabled: open && comboboxOpen && canAssignRoles
	});

	const unselectedRoles = (roles ?? []).filter(
		(role) => !role.role_association_type && !role.role_associated_id && !selectedRoles.some((selected) => selected.role_id === role.role_id)
	);

	const handleOpenChange = (value: boolean) => {
		setOpen(value);
		if (!value) {
			setEmail("");
			setSelectedRoles([]);
			setComboboxOpen(false);
			setSearch("");
		}
	};

	const invite = useMutation({
		mutationFn: async () => {
			const body: InviteBody = {
				email: email.trim(),
				role_ids: canAssignRoles ? selectedRoles.map((role) => role.role_id) : []
			};
			const r = await sendServerRequest<Record<string, unknown>, [], InviteBody>({ method: "POST", url: "/email-invitations/create", body }, auth);
			r.match(
				() => undefined,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			toast.success(t("users:invite.created-toast"));
			queryClient.invalidateQueries({ queryKey: ["users"] });
			handleOpenChange(false);
		},
		onError: (err: LateriteServerResponse) => {
			if (err.error === "risk-blocked") {
				toast.error(t("common:error.risk-blocked"));
			} else {
				toast.error(err.message ?? t("users:invite.error-toast"));
			}
		}
	});

	return (
		<Dialog open={open} onOpenChange={(value) => { if (!invite.isPending) handleOpenChange(value); }}>
			<DialogTrigger render={<Button variant="outline" icon={UserPlus} />}>{t("users:invite.button")}</DialogTrigger>
			<DialogContent className="sm:max-w-100">
				<form onSubmit={(event) => {
					event.preventDefault();
					if (!invite.isPending) invite.mutate();
				}}>
					<DialogHeader>
						<DialogTitle>{t("users:invite.title")}</DialogTitle>
						<DialogDescription>{t("users:invite.description")}</DialogDescription>
					</DialogHeader>
					<FieldGroup className="py-4">
						<Field>
							<FieldLabel htmlFor={emailId}>{t("users:invite.email-label")}</FieldLabel>
							<Input id={emailId} type="email" autoComplete="email" required maxLength={100} value={email} onChange={(event) => setEmail(event.target.value)} disabled={invite.isPending} />
						</Field>
						{canAssignRoles && (
							<Field>
								<FieldLabel>{t("users:invite.role-label")}</FieldLabel>
								<Combobox
									items={unselectedRoles}
									value={null}
									open={comboboxOpen}
									inputValue={search}
									filter={null}
									disabled={invite.isPending}
									itemToStringLabel={(role: Role) => role.role_name}
									isItemEqualToValue={(item, value) => item.role_id === value.role_id}
									onOpenChange={(isOpen) => {
										setComboboxOpen(isOpen);
										if (!isOpen) setSearch("");
									}}
									onValueChange={(role) => {
										if (role) setSelectedRoles([...selectedRoles, role]);
										setComboboxOpen(false);
										setSearch("");
									}}
									onInputValueChange={(value, { reason }) => {
										setSearch(value);
										if (reason !== "item-press") setComboboxOpen(true);
									}}
								>
									<ComboboxTrigger aria-label={t("users:invite.role-label")}>
										<span className="text-muted-foreground truncate">{t("users:dialog.roles-placeholder")}</span>
									</ComboboxTrigger>
									<ComboboxContent className="p-0" align="start">
										<ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />
										{isFetching && <div className="text-muted-foreground px-2 py-4 text-sm">{t("users:loading")}</div>}
										{isError ? (
											<div className="text-danger px-2 py-4 text-sm">{t("users:invite.roles-error")}</div>
										) : (
											<ComboboxEmpty>{t("users:dialog.no-roles")}</ComboboxEmpty>
										)}
										<ComboboxList>
											{unselectedRoles.map((role) => (
												<ComboboxItem key={role.role_id} value={role}>
													<span className="text-sm">{role.role_name}</span>
												</ComboboxItem>
											))}
										</ComboboxList>
									</ComboboxContent>
								</Combobox>
								{selectedRoles.length === 0 ? (
									<FieldDescription>{t("users:invite.no-role-description")}</FieldDescription>
								) : (
									<div className="divide-y rounded-md border">
										{selectedRoles.map((role) => (
											<div key={role.role_id} className="flex items-center justify-between py-1 pr-1 pl-3">
												<span className="truncate text-sm font-medium">{role.role_name}</span>
												<Button type="button" variant="ghost" size="icon-sm" icon={X} disabled={invite.isPending} aria-label={t("users:invite.remove-role", { role: role.role_name })} onClick={() => setSelectedRoles(selectedRoles.filter((selected) => selected.role_id !== role.role_id))} />
											</div>
										))}
									</div>
								)}
							</Field>
						)}
					</FieldGroup>
					<DialogFooter>
						<Button type="button" variant="outline" disabled={invite.isPending} onClick={() => handleOpenChange(false)}>{t("users:invite.cancel")}</Button>
						<Button type="submit" disabled={!email.trim() || invite.isPending} loading={invite.isPending}>{t("users:invite.create")}</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
};
