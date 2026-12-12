// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import DotPatternBackground from "@/components/layout/dot-pattern";
import Page from "@/components/layout/page";
import { CreatePageButton } from "@/components/pages/create-page-button";
import { PageTabs } from "@/components/pages/page-tabs";
import { AuthContext } from "@/lib/common/auth";
import { ProjectPage } from "@/lib/common/server/entity-types";
import { fetch } from "@fetch";
import { useAuth } from "@auth";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Outlet, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export const userPagesQueryOptions = (userId: string, auth: AuthContext) =>
	queryOptions({
		queryKey: ["pages", "user", userId],
		queryFn: async () =>
			(await fetch<ProjectPage>(
				{
					method: "GET",
					url: "/pages",
					params: {
						association_type: "user",
						associated_id: userId,
						columns: ["page_id", "page_title", "page_icon", "page_type", "page_meta", "page_order_key"]
					}
				},
				auth
			)) ?? []
	});

export const Route = createFileRoute("/app/tasks")({
	component: RouteComponent,
	loader: async ({ context }) => {
		const pages = await context.queryClient.query({ ...userPagesQueryOptions(context.auth.activeSession!.user_id, context.auth), staleTime: "static" });
		return { pages };
	}
});

function RouteComponent() {
	const auth = useAuth();
	const { t } = useTranslation("tasks");
	const userId = auth.activeSession!.user_id;
	const { data: pages } = useSuspenseQuery(userPagesQueryOptions(userId, auth));
	const { page_id } = useParams({ strict: false });
	const activePage = pages.find((page) => page.page_id === page_id);

	return (
		<Page className="flex flex-col overflow-hidden" defaultPadding={false}>
			<div className="border-b pt-4 pr-[calc(1.25rem+env(safe-area-inset-right))] pl-[calc(1.25rem+env(safe-area-inset-left))] md:pr-[calc(2.5rem+env(safe-area-inset-right))] md:pl-[calc(2.5rem+env(safe-area-inset-left))]">
				<p className="text-lg font-medium sm:text-2xl">{t("my-tasks")}</p>

				<div className="mt-4 mb-2 flex items-center justify-start gap-2">
					<PageTabs
						associationType="user"
						associatedId={userId}
						pagesQueryKey={["pages", "user", userId]}
						pages={pages}
						activePageId={activePage?.page_id ?? null}
						canUpdate
						canDelete
					/>

					<CreatePageButton associationType="user" associatedId={userId} pagesQueryKey={["pages", "user", userId]} types={["task-board", "task-list"]} />
				</div>
			</div>

			<div className="relative min-h-0 flex-1 overflow-auto pb-[env(safe-area-inset-bottom)]">
				{activePage?.page_type === "task-board" && <DotPatternBackground />}

				<div className="flex h-full w-auto flex-col">
					<Outlet />
				</div>
			</div>
		</Page>
	);
}
