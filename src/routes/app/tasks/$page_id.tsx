// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, notFound, retainSearchParams } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { z } from "zod";
import { taskPageView, tasksQueryOptions, taskViewFilters } from "@/components/tasks/query";
import { TaskViewPage } from "@/components/pages/task-view-page";
import { userPagesQueryOptions } from "../tasks";

export const Route = createFileRoute("/app/tasks/$page_id")({
	component: RouteComponent,
	validateSearch: z.object({ s: z.string().optional() }).parse,
	loaderDeps: ({ search }) => search,
	loader: async ({ params, context, deps }) => {
		const userId = context.auth.activeSession!.user_id;
		const pages = await context.queryClient.query({ ...userPagesQueryOptions(userId, context.auth), staleTime: "static" });
		const page = pages.find((p) => p.page_id === params.page_id);

		if (!page) throw notFound();

		await context.queryClient.query({ ...tasksQueryOptions(userId, "assignee", taskViewFilters(taskPageView(page.page_meta), deps.s), context.auth), staleTime: "static" });

		return { page };
	},
	search: {
		middlewares: [retainSearchParams(["s"])]
	}
});

function RouteComponent() {
	const auth = useAuth();
	const userId = auth.activeSession!.user_id;
	const { page_id } = Route.useParams();
	const { data: pages } = useSuspenseQuery(userPagesQueryOptions(userId, auth));
	const page = pages.find((p) => p.page_id === page_id);
	const navigate = Route.useNavigate();
	const search = Route.useSearch();

	if (!page) return null;

	return (
		<TaskViewPage
			key={page.page_id}
			page={page}
			associatedId={userId}
			associationType="assignee"
			pagesQueryKey={["pages", "user", userId]}
			canSaveView
			searchTerm={search.s}
			onSearch={async (term) => {
				if (search.s !== term) {
					await navigate({ search: (prev) => ({ ...prev, s: term }), replace: true });
				}
			}}
		/>
	);
}
