// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useGlobalDialog } from "@/context/dialog";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { useEffect } from "react";

export const Route = createFileRoute("/share/task/$association_type/$associated_id/$task_id")({
	component: RouteComponent
});

function RouteComponent() {
	const { association_type, associated_id, task_id } = Route.useParams();
	const { setTaskSheet } = useGlobalDialog();
	const navigate = useNavigate();

	useEffect(() => {
		const associationType: TaskAssociationType | undefined =
			association_type === "project" || association_type === "assignee" ? association_type : undefined;

		setTaskSheet({ open: true, taskId: task_id, associatedId: associated_id, associationType });

		if (association_type === "project") {
			navigate({ to: "/app/projects/$project_id", params: { project_id: associated_id }, replace: true });
			return;
		}

		navigate({ to: "/app/tasks", replace: true });
	}, [association_type, associated_id, task_id]);

	return null;
}
