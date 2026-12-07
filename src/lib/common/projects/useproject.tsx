// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { fetch } from "@fetch";
import { Project } from "@/lib/common/server/entity-types";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";

/**
 * A React hook that provides functionality to mutate projects.
 *
 * @param projectId - The ID of the project to be mutated
 * @returns An object containing the functions
 */
export const useProject = (projectId: string) => {
	const auth = useAuth();

	const update = useMutation({
		mutationFn: (data: Partial<Project>) =>
			fetch<{ project_id: string }, [], Partial<Project>>(
				{
					url: `/v1/projects/${projectId}/update`,
					method: "POST",
					body: data
				},
				auth
			),
		onSuccess: () => {
			// queryClient.setQueryData(["project", projectId], updatedProjectData);
		},
		onError: (error: Error) => {
			console.error(error);
			toast.error("Error while updating project"); // Corrected typo from "task" to "project"
		}
	});

	return { update };
};
