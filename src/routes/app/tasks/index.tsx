// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, redirect } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { userPagesQueryOptions } from "../tasks";

export const Route = createFileRoute("/app/tasks/")({
	component: RouteComponent,
	loader: async ({ context }) => {
		const pages = await context.queryClient.query({ ...userPagesQueryOptions(context.auth.activeSession!.user_id, context.auth), staleTime: "static" });

		if (pages[0]) {
			throw redirect({ to: "/app/tasks/$page_id", params: { page_id: pages[0].page_id }, replace: true });
		}
	}
});

function RouteComponent() {
	const { t } = useTranslation("tasks");

	return <p className="text-foreground-muted px-5 py-4 text-sm md:px-10">{t("no-pages")}</p>;
}
