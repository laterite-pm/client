// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { TaskGroup, TaskSection } from "@/lib/common/tasks/groups";
import { useTask } from "@/lib/common/tasks/usetask";

interface UseTaskActionsProps {
	task: TaskSection["tasks"][number];
	sectionId: string;
	queryKey: string[];
	associatedId: string;
}

export const useTaskActions = ({ task, sectionId, queryKey, associatedId }: UseTaskActionsProps) => {
	const queryClient = useQueryClient();
	const { update, setAssignee, setOrder } = useTask(task.task_id);

	// Read from the cache instead of passed in as a prop, so a change to any section
	// doesn't re-render every task.
	const sections = queryClient.getQueryData<TaskGroup[]>(queryKey)?.filter((group) => group.group_type === "sections");

	const submitTitle = async (element: HTMLElement) => {
		const title = element.textContent?.trim();

		if (!title || title === task.task_name) {
			element.textContent = task.task_name ?? null;
			return;
		}

		const result = await update({ task_name: title });

		result.match(
			() => {
				queryClient.refetchQueries({ queryKey });
			},
			(err) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
				element.textContent = task.task_name ?? null;
			}
		);
	};

	const setTaskAssignee = async (userId: string) => {
		const result = await setAssignee(userId);

		result.match(
			() => {
				queryClient.refetchQueries({ queryKey });
			},
			(err) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
			}
		);
	};

	const moveToSection = async (section: TaskSection) => {
		if (section.section_id === sectionId && section.tasks?.[0]?.task_id === task.task_id) return;

		const firstTask = section.tasks?.find((sectionTask) => sectionTask.task_id !== task.task_id);

		const result = await setOrder({
			associatedId,
			nextOrderKey: firstTask?.task_association_order_key,
			newSectionId: section.section_id === sectionId ? undefined : section.section_id
		});

		result.match(
			() => {
				queryClient.refetchQueries({ queryKey });
			},
			(err) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);

				// The task is no longer part of this context, so our data is stale
				if ((err as Record<string, any>).error === "task-association-not-found") queryClient.refetchQueries({ queryKey });
			}
		);
	};

	return { sections, submitTitle, setTaskAssignee, moveToSection };
};
