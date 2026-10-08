// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { RoleDialog } from "@/components/settings/role-dialog";
import { RolesTable } from "@/components/settings/roles-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/app/projects/$project_id/settings/roles")({
	component: RouteComponent,
	staticData: {
		crumb: "projects.roles"
	}
});

function RouteComponent() {
	const { t } = useTranslation();
	const { project_id } = Route.useParams();

	return (
		<Card className="w-full">
			<CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
				<div className="flex flex-col space-y-1.5">
					<CardTitle>{t("roles:project.title")}</CardTitle>
					<CardDescription>{t("roles:project.description")}</CardDescription>
				</div>
				<RoleDialog
					associatedType="project"
					associatedId={project_id}
					trigger={
						<Button variant="outline" icon={Plus}>
							{t("roles:new-role")}
						</Button>
					}
				/>
			</CardHeader>

			<CardContent className="space-y-4">
				<RolesTable associatedType="project" associatedId={project_id} />
			</CardContent>
		</Card>
	);
}
