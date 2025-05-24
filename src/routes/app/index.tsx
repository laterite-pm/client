// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@auth";
import Page from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { TaskStatusWidget } from "@/components/widgets/task-status";
import { TaskTableWidget } from "@/components/widgets/task-table";
import { ActivityFeedWidget } from "@/components/widgets/activity-feed";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { formatDate } from "@/lib/common/dates";
export const Route = createFileRoute("/app/")({
	component: RouteComponent
});

function RouteComponent() {
	const { activeSession } = useAuth();
	const { t, i18n } = useTranslation("dashboard");
	const now = new Date();
	const hour = now.getHours();
	const timeOfDay = hour < 5 ? "night" : hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
	const firstName = (activeSession?.display_name ?? "").split(" ")[0] || t("fallback-name");

	return (
		<Page>
			<div className="flex flex-col gap-8">
				<div className="flex flex-wrap items-end justify-between gap-4">
					<div>
						<p className="text-foreground-muted text-sm">{formatDate(now.toISOString(), undefined, { year: false, weekday: true, language: i18n.language })}</p>
						<h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t(`greeting.${timeOfDay}`, { name: firstName })}</h1>
						<p className="text-foreground-muted mt-1 text-sm">{t("subtitle")}</p>
					</div>

					<div className="flex items-center gap-2">
						<Button icon={Plus}>{t("new-task")}</Button>
					</div>
				</div>
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
					<TaskStatusWidget metric="open" />
					<TaskStatusWidget metric="overdue" />
					<TaskStatusWidget metric="completed" />
					<TaskStatusWidget metric="activity" />
				</div>

				<div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
					<div className="xl:col-span-2">
						<TaskTableWidget />
					</div>
					<ActivityFeedWidget />
				</div>
			</div>
		</Page>
	);
}
