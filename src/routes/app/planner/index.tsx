// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import Page from "@/components/layout/page";
import Planner from "@/components/planner";

export const Route = createFileRoute("/app/planner/")({
	component: RouteComponent
});

function RouteComponent() {
	return (
		<Page className="flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]" defaultPadding={false}>
			<Planner />
		</Page>
	);
}
