// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { ColumnDef } from "@tanstack/react-table";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { sortableTableFeatures, TableSortableHeader } from "@/components/ui/table";
import { UserAvatarRaw } from "@/components/ui/avatar";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { User } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { CollaboratorsCard, useCollaboratorsTableState } from "./collaborators-card";

type IndirectCollaborator = User & {
	task_association_type: "user" | "assignee";
};

export const IndirectCollaboratorsCard: React.FC<{ projectId: string }> = ({ projectId }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const state = useCollaboratorsTableState();

	const { data: collaborators, isFetching } = useQuery({
		queryKey: ["project-collaborators", "indirect", projectId, ...state.queryKey],
		queryFn: () => {
			return fetchSingle<RowWithMeta<IndirectCollaborator>>(
				{
					method: "GET",
					url: `/projects/${projectId}/collaborators/indirect`,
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

	const columns: ColumnDef<typeof sortableTableFeatures, IndirectCollaborator>[] = [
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
					</div>
				);
			}
		},
		{
			accessorKey: "email",
			header: ({ column }) => <TableSortableHeader column={column} label={t("projects:collaborators.columns.email")} />,
			cell: ({ row }) => <span className="text-foreground-muted">{row.original.email}</span>
		},
		{
			accessorKey: "task_association_type",
			header: t("projects:collaborators.columns.type"),
			cell: () => {
				return <Badge variant="gray">{t(`projects:collaborators.types.task`)}</Badge>;
			}
		}
	];

	return (
		<CollaboratorsCard
			title={t("projects:collaborators.indirect.title")}
			description={t("projects:collaborators.indirect.description")}
			columns={columns}
			data={collaborators?.data ?? []}
			total={collaborators?.meta.count ?? 0}
			isFetching={isFetching}
			state={state}
		/>
	);
};
