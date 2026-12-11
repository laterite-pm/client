// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useGlobalDialog } from "@/context/dialog";
import { useEffect } from "react";
import { z } from "zod";

// Opens a task on its own, which is how a subtask is opened: it has no project or assignee association.
export const Route = createFileRoute("/share/task/$task_id")({
	component: RouteComponent,
	validateSearch: z.object({ project: z.string().optional() }).parse
});

function RouteComponent() {
	const { task_id } = Route.useParams();
	const { project } = Route.useSearch();
	const { setTaskSheet } = useGlobalDialog();
	const navigate = useNavigate();

	useEffect(() => {
		// The project is only where the sheet opens on top of, a subtask can't be fetched through the project of its parents.
		setTaskSheet({ open: true, taskId: task_id });

		if (project) {
			navigate({ to: "/app/projects/$project_id", params: { project_id: project }, replace: true });
			return;
		}

		navigate({ to: "/app/tasks", replace: true });
	}, [task_id, project]);

	return null;
}
