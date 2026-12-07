// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/app/projects")({
	component: () => <Outlet />,
	staticData: {
		crumb: "projects.projects"
	}
});
