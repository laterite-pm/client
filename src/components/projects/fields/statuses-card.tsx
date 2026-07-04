// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Status } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { fetch as fetchList, sendServerRequest } from "@fetch";
import { FieldOptionRows } from "./field-option-rows";
import { StatusDialog } from "./status-dialog";
import { DeleteStatusDialog } from "./delete-status-dialog";

export const StatusesCard: React.FC<{ projectId: string }> = ({ projectId }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();

	const { data: statuses } = useQuery({
		queryKey: ["project-statuses", projectId],
		queryFn: () =>
			fetchList<Status>(
				{
					method: "GET",
					url: "/statuses",
					params: {
						status_type: "task",
						association_type: "project",
						associated_id: projectId,
						columns: "status_id,status_name,status_icon,status_color,status_is_final",
						limit: 100
					}
				},
				auth
			)
	});

	return (
		<div className="w-full">
			<CardHeader>
				<CardTitle>{t("projects:fields.statuses.title")}</CardTitle>
				<CardDescription>{t("projects:fields.statuses.description")}</CardDescription>
			</CardHeader>

			<CardContent>
				<FieldOptionRows
					options={(statuses ?? []).map((status) => ({
						id: status.status_id,
						name: status.status_name,
						color: status.status_color,
						icon: status.status_icon,
						label: status.status_is_final ? "Closes task" : undefined,
						actions: (
							<>
								<StatusDialog projectId={projectId} status={status} trigger={<Button variant="ghost" size="icon-sm" icon={Pencil} />} />
								<DeleteStatusDialog projectId={projectId} status={status} />
							</>
						)
					}))}
					onAdd={async (name, color) => {
						const r = await sendServerRequest<{ status_id: string }, [], Partial<Status> & { association_type: "project"; associated_id: string }>(
							{
								method: "POST",
								url: "/statuses/create",
								body: {
									status_type: "task",
									association_type: "project",
									associated_id: projectId,
									status_name: name,
									status_color: color
								}
							},
							auth
						);

						r.match(
							() => {
								queryClient.invalidateQueries({ queryKey: ["project-statuses", projectId] });
								queryClient.invalidateQueries({ queryKey: ["statuses"] });
							},
							(err) => {
								toast.error(err.message ?? t("projects:fields.statuses.error-toast"));
							}
						);
					}}
				/>
			</CardContent>
		</div>
	);
};
