// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, notFound, retainSearchParams } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { mePermissionsQueryOptions, permissionMatch, visiblePages } from "@/lib/common/permission";
import { z } from "zod";
import { taskPageView, tasksQueryOptions, taskViewFilters } from "@/components/tasks/query";
import { TaskViewPage } from "@/components/pages/task-view-page";
import { FileBrowser } from "@/components/files/browser";
import { ProjectOverview } from "@/components/projects/project-overview";
import Planner from "@/components/planner";
import { projectQueryOptions } from "../$project_id";
import { Notepad } from "@/components/notepad";

const pageSearch = z.object({
	s: z.string().optional(),
	directory_id: z.string().optional()
});

export const Route = createFileRoute("/app/projects/$project_id/$page_id")({
	component: RouteComponent,
	validateSearch: pageSearch.parse,
	loaderDeps: ({ search }) => search,
	loader: async ({ params, context, deps }) => {
		const [project, permissions] = await Promise.all([
			context.queryClient.query({ ...projectQueryOptions(params.project_id, context.auth), staleTime: "static" }),
			context.queryClient.query({ ...mePermissionsQueryOptions(params.project_id, context.auth), staleTime: "static" })
		]);
		// A page the user may not open is not there, like its tab is not shown
		const page = visiblePages(project?.pages, permissions?.data).find((p) => p.page_id === params.page_id);

		if (!page) throw notFound();

		if (page.page_type === "task-board" || page.page_type === "task-list") {
			await context.queryClient.query({
				...tasksQueryOptions(params.project_id, "project", taskViewFilters(taskPageView(page.page_meta), deps.s), context.auth),
				staleTime: "static"
			});
		}

		return { page };
	},
	search: {
		middlewares: [retainSearchParams(["s"])]
	},
	staticData: {
		crumb: "projects.page"
	}
});

function RouteComponent() {
	const auth = useAuth();
	const { project_id, page_id } = Route.useParams();
	const { data: project } = useSuspenseQuery(projectQueryOptions(project_id, auth));
	const { data: permissions } = useSuspenseQuery(mePermissionsQueryOptions(project_id, auth));
	const page = project?.pages?.find((p) => p.page_id === page_id);
	const navigate = Route.useNavigate();
	const search = Route.useSearch();

	const onSearch = async (term: string) => {
		if (search.s !== term) {
			await navigate({
				search: (prev) => ({ ...prev, s: term }),
				replace: true
			});
		}
	};

	if (!page) return null;

	switch (page.page_type) {
		case "task-board":
		case "task-list":
			return (
				<TaskViewPage
					key={page.page_id}
					page={page}
					associatedId={project_id}
					associationType="project"
					pagesQueryKey={["project", project_id]}
					canSaveView={permissionMatch(permissions?.data, "projects:update-pages")}
					searchTerm={search.s}
					onSearch={onSearch}
				/>
			);
		case "files":
			return <FileBrowser associatedId={project_id} associationType="project" />;
		case "planner":
			return <Planner key={project_id} projectId={project_id} />;
		case "project-overview":
			return <ProjectOverview key={project_id} />;
		case "notepad":
			return <Notepad associatedId={project_id} associationType="project" />;
	}
}
