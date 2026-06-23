// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { DirectCollaboratorsCard } from "@/components/projects/collaborators/direct-collaborators-card";
import { IndirectCollaboratorsCard } from "@/components/projects/collaborators/indirect-collaborators-card";

export const Route = createFileRoute("/app/projects/$project_id/settings/collaborators")({
	component: RouteComponent,
	staticData: {
		crumb: "projects.collaborators"
	}
});

function RouteComponent() {
	const { project_id } = Route.useParams();

	return (
		<div className="w-full space-y-4">
			<DirectCollaboratorsCard projectId={project_id} />
			<IndirectCollaboratorsCard projectId={project_id} />
		</div>
	);
}
