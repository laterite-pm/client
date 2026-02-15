// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { ThemeCard } from "@/components/settings/appearance/theme-card";
import { TaskListCard } from "@/components/settings/appearance/task-list-card";

export const Route = createFileRoute("/app/settings/appearance")({
	component: RouteComponent,
	staticData: {
		crumb: "settings.appearance"
	}
});

function RouteComponent() {
	return (
		<div className="flex w-full flex-col gap-4">
			<ThemeCard />
			<TaskListCard />
		</div>
	);
}
