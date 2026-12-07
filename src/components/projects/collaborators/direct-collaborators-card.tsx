// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ColumnDef } from "@tanstack/react-table";
import { isPast, parseISO } from "date-fns";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { sortableTableFeatures, TableSortableHeader } from "@/components/ui/table";
import { UserAvatarRaw } from "@/components/ui/avatar";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { UserDialog } from "@/components/settings/user-dialog";
import { User } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { CollaboratorsCard, useCollaboratorsTableState } from "./collaborators-card";
import { InviteCollaboratorDialog } from "./invite-collaborator-dialog";
import { permissionMatch } from "@/lib/common/permission";
import { useLoaderData } from "@tanstack/react-router";

type DirectCollaborator = User & {
	invite_id: string | null;
	invite_expires: string | null;
};

export const DirectCollaboratorsCard: React.FC<{ projectId: string }> = ({ projectId }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const state = useCollaboratorsTableState();
	const { permissions } = useLoaderData({ from: "/app/projects/$project_id" });

	const { data: collaborators, isFetching } = useQuery({
		queryKey: ["project-collaborators", "direct", projectId, ...state.queryKey],
		queryFn: () => {
			return fetchSingle<RowWithMeta<DirectCollaborator>>(
				{
					method: "GET",
					url: `/projects/${projectId}/collaborators`,
					params: {
						...state.params,
						columns: ["user_id", "first_name", "last_name", "email"]
					}
				},
				auth
			);
		},
		placeholderData: keepPreviousData
	});

	const columns: ColumnDef<typeof sortableTableFeatures, DirectCollaborator>[] = [
		{
			accessorKey: "first_name",
			header: ({ column }) => <TableSortableHeader column={column} label={t("projects:collaborators.columns.name")} />,
			cell: ({ row }) => {
				const user = row.original;
				return (
					<div className="flex items-center gap-3">
						<UserAvatarRaw user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />

						<span className="font-medium">
							{user.first_name} {user.last_name}
						</span>

						{user.invite_id &&
							(user.invite_expires && isPast(parseISO(user.invite_expires)) ? (
								<Badge variant="danger" icon="clock-alert">
									{t("projects:collaborators.invite-expired")}
								</Badge>
							) : (
								<Badge variant="info" icon="clock">
									{t("projects:collaborators.invited")}
								</Badge>
							))}
					</div>
				);
			}
		},
		{
			accessorKey: "email",
			header: ({ column }) => <TableSortableHeader column={column} label={t("projects:collaborators.columns.email")} />,
			cell: ({ row }) => <span className="text-foreground-muted">{row.original.email}</span>
		}
	];

	return (
		<CollaboratorsCard
			title={t("projects:collaborators.direct.title")}
			description={t("projects:collaborators.direct.description")}
			columns={columns}
			data={collaborators?.data ?? []}
			total={collaborators?.meta.count ?? 0}
			isFetching={isFetching}
			state={state}
			focusSearchShortcut
			action={permissionMatch(permissions?.data, "projects:manage-collaborators") ? <InviteCollaboratorDialog projectId={projectId} /> : undefined}
			renderRow={
				permissionMatch(permissions?.data, "projects:manage-collaborators")
					? (user, row) => <UserDialog scope="project" user={user} trigger={row} associatedId={projectId} associatedType="project" />
					: undefined
			}
		/>
	);
};
