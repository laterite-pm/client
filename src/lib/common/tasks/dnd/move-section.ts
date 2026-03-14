// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { SortableDraggable } from "@dnd-kit/dom/sortable";
import { TaskGroup } from "@/lib/common/tasks/groups";
import { taskGroupId } from "../groups";

/**
 * Moves a section to a new position in the sections array during drag and drop operations.
 *
 * @param sections - Array of task sections
 * @param source - The draggable source element containing the section being moved
 * @param target - The target section to drop the section after
 * @returns Updated array of sections with the section moved to the new position
 */
const moveSection = (sections: TaskGroup[], source: SortableDraggable<any>, target: any) => {
	const sectionIndex = sections.findIndex((s) => taskGroupId(s) === source.id);
	if (sectionIndex === -1) return sections;

	const section = sections[sectionIndex];
	let targetIndex: number;

	if (target.type !== "taskSection") return sections;

	targetIndex = sections.findIndex((s) => taskGroupId(s) === target.id);

	if (targetIndex === -1 || targetIndex === sectionIndex) return sections;

	const newSections = [...sections];
	newSections.splice(sectionIndex, 1);
	newSections.splice(targetIndex, 0, section);

	return newSections;
};

export default moveSection;
