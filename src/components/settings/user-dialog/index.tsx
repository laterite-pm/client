// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { ReactElement, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Role, User, UserPermission } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { cn } from "@/lib/common/utils";
import { PermissionsScope } from "@/components/permissions";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";
import { DetailsTab } from "./details-tab";
import { PermissionsTab } from "./permissions-tab";
import { RolesTab } from "./roles-tab";

export type UserRole = { role_id: string; role_name: string; role_associated_id: string | null };

interface UserDialogProps {
	user: User;
	scope?: PermissionsScope;
	trigger: ReactElement;
	associatedId?: string;
	/** Restricts the assignable roles to this association type. */
	associatedType?: Role["role_association_type"];
}

export const UserDialog: React.FC<UserDialogProps> = ({ user, scope, trigger, associatedId, associatedType }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const [open, setOpen] = useState(false);
	const [activeTab, setActiveTab] = useState(scope === "project" ? "roles" : "details");
	const [unsavedChanges, setUnsavedChanges] = useState(false);
	const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
	const canBlock = auth.hasPermission("users:block") && auth.activeSession?.user_id !== user.user_id;

	// Permissions granted by a role in the project aren't in the session.
	const { data: myPermissions } = useQuery(mePermissionsQueryOptions(associatedId, auth));

	const canReadRoles = permissionMatch(myPermissions?.data, "roles:read");
	const canReadPermissions = permissionMatch(myPermissions?.data, "users:read-permissions");
	const canGrant = permissionMatch(myPermissions?.data, "users:grant-permissions");
	const initialTab = scope === "project" ? (canReadRoles ? "roles" : "permissions") : "details";

	const { data: userRoles } = useQuery({
		queryKey: ["user-roles", user.user_id, associatedId],
		queryFn: () => fetchSingle<RowWithMeta<UserRole>>({ method: "GET", url: `/users/${user.user_id}/roles`, params: { associated_id: associatedId, global: associatedId === undefined } }, auth),
		enabled: open && canReadRoles
	});

	const { data: permissions } = useQuery({
		queryKey: ["permissions", user.user_id, associatedId],
		queryFn: () => fetchSingle<RowWithMeta<UserPermission>>({ method: "GET", url: `/users/${user.user_id}/permissions`, params: { associated_id: associatedId } }, auth),
		enabled: open && canReadPermissions
	});

	// In a project, someone who may read neither tab gets no dialog.
	if (scope === "project" && myPermissions && !canReadRoles && !canReadPermissions) {
		return trigger;
	}

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => {
				if (!isOpen && unsavedChanges) {
					setPendingNavigation("close");
				} else {
					setOpen(isOpen);
					setActiveTab(initialTab);
				}
			}}
		>
			<DialogTrigger render={trigger} />
			<DialogContent className={cn("flex max-h-[calc(100dvh-2rem)] min-h-120 flex-col", activeTab === "permissions" ? "sm:max-w-3xl" : "sm:max-w-lg")}>
				<DialogHeader>
					<DialogTitle>{t("users:dialog.title")}</DialogTitle>
					<DialogDescription>{t("users:dialog.description")}</DialogDescription>
				</DialogHeader>

				<Tabs
					value={activeTab}
					onValueChange={(tab) => {
						if (unsavedChanges) {
							setPendingNavigation(tab);
						} else {
							setActiveTab(tab);
						}
					}}
					className="min-h-0 flex-1"
				>
					<TabsList>
						{scope !== "project" && <TabsTrigger value="details">{t("users:dialog.details-tab")}</TabsTrigger>}
						{canReadRoles && <TabsTrigger value="roles">{t("users:dialog.roles-tab")}</TabsTrigger>}
						{canReadPermissions && <TabsTrigger value="permissions">{t("users:dialog.permissions-tab")}</TabsTrigger>}
					</TabsList>

					{scope !== "project" && (
						<TabsContent value="details" className="flex min-h-0 flex-1 flex-col">
							<DetailsTab userId={user.user_id} canBlock={canBlock} onSaved={() => setOpen(false)} />
						</TabsContent>
					)}

					{canReadRoles && (
						<TabsContent value="roles" className="flex min-h-0 flex-1 flex-col">
							<p className="text-muted-foreground mb-2 text-sm">{t("users:dialog.roles-tab-description")}</p>
							{userRoles ? (
								<RolesTab
									userId={user.user_id}
									associatedId={associatedId}
									associatedType={associatedType}
									userRoles={userRoles.data}
									canEdit={canGrant}
									onUnsavedChanges={setUnsavedChanges}
									onSaved={() => setOpen(false)}
								/>
							) : (
								<div className="text-muted-foreground flex h-24 items-center justify-center text-sm">{t("users:loading")}</div>
							)}
						</TabsContent>
					)}

					{canReadPermissions && (
						<TabsContent value="permissions" className="flex min-h-0 flex-1 flex-col">
							<p className="text-muted-foreground mb-2 text-sm">{t("users:dialog.permissions-tab-description")}</p>
							{permissions ? (
								<PermissionsTab
									userId={user.user_id}
									scope={scope}
									associatedId={associatedId}
									permissions={permissions.data}
									canEdit={canGrant}
									onUnsavedChanges={setUnsavedChanges}
									onSaved={() => setOpen(false)}
								/>
							) : (
								<div className="text-muted-foreground flex h-24 items-center justify-center text-sm">{t("users:loading")}</div>
							)}
						</TabsContent>
					)}

				</Tabs>

				<AlertDialog
					open={pendingNavigation !== null}
					onOpenChange={(isOpen) => {
						if (!isOpen) {
							setPendingNavigation(null);
						}
					}}
				>
					<AlertDialogContent>
						<AlertDialogHeader>
							<AlertDialogTitle>{t("users:dialog.discard.title")}</AlertDialogTitle>
							<AlertDialogDescription>{t("users:dialog.discard.description")}</AlertDialogDescription>
						</AlertDialogHeader>
						<AlertDialogFooter>
							<AlertDialogCancel onClick={() => setPendingNavigation(null)}>{t("users:dialog.discard.keep")}</AlertDialogCancel>
							<AlertDialogAction
								variant="destructive"
								onClick={() => {
									if (pendingNavigation === "close") {
										setOpen(false);
									} else if (pendingNavigation) {
										setActiveTab(pendingNavigation);
									}
									setPendingNavigation(null);
								}}
							>
								{t("users:dialog.discard.confirm")}
							</AlertDialogAction>
						</AlertDialogFooter>
					</AlertDialogContent>
				</AlertDialog>
			</DialogContent>
		</Dialog>
	);
};
