// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CustomFieldPanel } from "@/components/projects/fields/custom-field-panel";
import { FieldsList } from "@/components/projects/fields/fields-list";
import { StatusesCard } from "@/components/projects/fields/statuses-card";
import { Card } from "@/components/ui/card";
import { CustomField } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { fetch as fetchList } from "@fetch";

export const Route = createFileRoute("/app/projects/$project_id/settings/fields")({
	component: RouteComponent,
	staticData: {
		crumb: "projects.fields"
	}
});

function RouteComponent() {
	const { project_id } = Route.useParams();
	const auth = useAuth();
	const [selected, setSelected] = useState("status");

	const { data: fields } = useQuery({
		queryKey: ["project-custom-fields", project_id],
		queryFn: () => {
			return fetchList<CustomField>(
				{
					method: "GET",
					url: `/projects/${project_id}/fields`
				},
				auth
			);
		}
	});

	const selectedField = fields?.find((field) => field.field_id === selected);

	return (
		<Card className="grid min-h-160 w-full grid-cols-1 lg:grid-cols-[17.5rem_1fr]">
			<FieldsList projectId={project_id} fields={fields ?? []} selected={selectedField ? selected : "status"} onSelect={setSelected} />

			{selectedField ? <CustomFieldPanel key={selectedField.field_id} projectId={project_id} field={selectedField} /> : <StatusesCard projectId={project_id} />}
		</Card>
	);
}
