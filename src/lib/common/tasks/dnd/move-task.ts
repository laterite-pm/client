// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { SortableDraggable } from "@dnd-kit/dom/sortable";
import { TaskGroup } from "@/lib/common/tasks/groups";
import { taskGroupId } from "../groups";

/**
 * Moves a task from its source section to a target section during drag and drop operations.
 * Handles both moving within the same section and moving between different sections.
 *
 * @param sections - Array of task sections containing the tasks
 * @param source - The draggable source element containing the task being moved
 * @param target - The target drop location (can be a task or section container)
 * @returns Updated array of sections with the task moved to the new position
 */
const moveTask = (sections: TaskGroup[], source: SortableDraggable<any>, target: any) => {
	const sourceSection = sections.find((s) => taskGroupId(s) === source.group);
	const task = sourceSection?.tasks?.find((t) => t.task_id === source.id);

	if (!sourceSection || !task) return sections;

	let targetSectionId: string | undefined;
	if (target.group) {
		targetSectionId = target.group;
	} else if (target.id?.toString().endsWith("-tasks")) {
		targetSectionId = target.id.toString().replace("-tasks", "");
	}

	if (!targetSectionId) return sections;

	const targetSection = sections.find((s) => taskGroupId(s) === targetSectionId);

	if (!targetSection) return sections;

	const isContainerDrop = target.id?.toString().endsWith("-tasks") || !target.id || (targetSection.tasks?.length ?? 0) === 0 || target.type === "taskContainer";
	const targetIndex = isContainerDrop
		? (targetSection.tasks?.length ?? 0) // Add at the end
		: (targetSection.tasks?.findIndex((t) => t.task_id === target.id) ?? -1);

	const t = sections.map((section) => {
		if (taskGroupId(section) === source.group) {
			const tasks = (section.tasks ?? []).filter((t) => t.task_id !== source.id);

			if (taskGroupId(section) === targetSectionId) {
				tasks.splice(targetIndex < 0 ? (section.tasks?.length ?? 0) : targetIndex, 0, task);
			}

			return { ...section, tasks };
		}
		if (taskGroupId(section) === targetSectionId) {
			const tasks = [...(section.tasks ?? [])];
			tasks.splice(isContainerDrop ? tasks.length : targetIndex < 0 ? 0 : targetIndex, 0, task);
			return { ...section, tasks };
		}
		return section;
	});

	return t;
};

export default moveTask;
