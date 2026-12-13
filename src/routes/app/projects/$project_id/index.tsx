// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LayoutPanelTop } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { mePermissionsQueryOptions, permissionMatch, visiblePages } from "@/lib/common/permission";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { CreatePageButton, addablePageTypes } from "@/components/pages/create-page-button";
import { projectQueryOptions } from "../$project_id";

export const Route = createFileRoute("/app/projects/$project_id/")({
	component: RouteComponent,
	loader: async ({ params, context }) => {
		const [project, permissions] = await Promise.all([
			context.queryClient.query({ ...projectQueryOptions(params.project_id, context.auth), staleTime: "static" }),
			context.queryClient.query({ ...mePermissionsQueryOptions(params.project_id, context.auth), staleTime: "static" })
		]);
		const firstPage = visiblePages(project?.pages, permissions?.data)[0];

		if (firstPage) {
			throw redirect({ to: "/app/projects/$project_id/$page_id", params: { project_id: params.project_id, page_id: firstPage.page_id }, replace: true });
		}
	}
});

function RouteComponent() {
	const auth = useAuth();
	const { t } = useTranslation("projects");
	const { project_id } = Route.useParams();
	const { data: permissions } = useSuspenseQuery(mePermissionsQueryOptions(project_id, auth));

	return (
		<div className="flex h-full items-center justify-center">
			<Empty className="min-h-64 max-w-100">
				<EmptyMedia variant="icon">
					<LayoutPanelTop />
				</EmptyMedia>

				{permissionMatch(permissions?.data, "projects:create-pages") ? (
					<>
						<EmptyHeader>
							<EmptyTitle>{t("tabs.empty.title")}</EmptyTitle>
							<EmptyDescription>{t("tabs.empty.description")}</EmptyDescription>
						</EmptyHeader>

						<EmptyContent>
							<CreatePageButton
								associationType="project"
								associatedId={project_id}
								pagesQueryKey={["project", project_id]}
								types={addablePageTypes(permissions?.data)}
								label={t("tabs.empty.create")}
							/>
						</EmptyContent>
					</>
				) : (
					<EmptyHeader>
						<EmptyTitle>{t("tabs.empty.title-no-permission")}</EmptyTitle>
						<EmptyDescription>{t("tabs.empty.description-no-permission")}</EmptyDescription>
					</EmptyHeader>
				)}
			</Empty>
		</div>
	);
}
