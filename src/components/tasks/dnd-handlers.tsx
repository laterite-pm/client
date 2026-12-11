// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { type DragDropEventHandlers, KeyboardSensor, PointerSensor } from "@dnd-kit/react";
import { isSortable } from "@dnd-kit/react/sortable";
import { toast } from "sonner";
import moveTask from "@/lib/common/tasks/dnd/move-task";
import moveSection from "@/lib/common/tasks/dnd/move-section";
import { useCallback, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTaskSection } from "@/lib/common/tasks/usetasksection";
import { useTask } from "@/lib/common/tasks/usetask";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getTaskQueryKey, tasksQueryOptions } from "./query";
import { useAuth } from "@auth";
import { TaskFilters } from "@/components/tasks/query";
import { NO_GROUP_ID, taskGroupId, TaskGroup } from "@/lib/common/tasks/groups";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { CustomField } from "@/lib/common/server/entity-types";
import { fetch } from "@fetch";

type UseTaskDndHandlersProps = {
	associatedId: string;
	associationType: TaskAssociationType;
	filters: TaskFilters;
};

export const sensors = [
	PointerSensor.configure({
		activatorElements(source) {
			return [source.element, source.handle];
		}
	}),
	KeyboardSensor
];

const useTaskDndHandlers = ({ associatedId, associationType, filters }: UseTaskDndHandlersProps) => {
	const auth = useAuth();
	const { t } = useTranslation("tasks");
	const [localSections, setLocalSections] = useState<TaskGroup[] | null>(null);
	const queryClient = useQueryClient();
	const { setOrder, setStatus, setAssignee, setDue, setField } = useTask();
	const { setOrder: setSectionOrder } = useTaskSection();

	// Every grouping but sections groups the tasks by something they hold, not by
	// a place they are put, so moving a task between those groups sets that on
	// the task instead of moving it to another section.
	const groupedBy = filters.grouping?.by ?? "sections";
	const groupIsProperty = groupedBy !== "sections";

	const { data: fields } = useQuery({
		queryKey: ["project-custom-fields", associatedId],
		queryFn: async () => (await fetch<CustomField>({ method: "GET", url: `/projects/${associatedId}/fields` }, auth)) ?? [],
		enabled: groupedBy === "field" && associationType === "project"
	});

	// A task with several tags is shown in the group of each of them, and a task
	// that is on screen more than once can't be dragged. Until the fields are
	// loaded the type of the field is not known.
	const groupField = fields?.find((field) => field.field_id === filters.grouping?.fieldId);
	const dragDisabled = groupedBy === "field" && (!groupField || groupField.field_type === "tags");

	const queryKey = useMemo(() => getTaskQueryKey(associatedId, associationType, filters), [associatedId, associationType, filters]);
	const { data: sections, isFetching } = useQuery(tasksQueryOptions(associatedId, associationType, filters, auth));
	// While dragging, empty groups stay visible so tasks can be dropped into them.
	const displaySections = useMemo(() => {
		if (localSections !== null) return localSections;
		if (filters.grouping?.showEmpty !== false) return sections;
		return sections?.filter((group) => group.tasks?.length);
	}, [sections, localSections, filters.grouping?.showEmpty]);

	const onDragStart = useCallback<NonNullable<DragDropEventHandlers["onDragStart"]>>(() => {
		setLocalSections(sections ? structuredClone(sections) : null);
	}, [sections]);

	const onDragOver = useCallback<NonNullable<DragDropEventHandlers["onDragOver"]>>(
		(event) => {
			const { source, target } = event.operation;
			event.preventDefault();

			if (!source || !target || !isSortable(source)) {
				return;
			}

			if (source.type === "taskSection") {
				if (target.type !== "taskSection") {
					return;
				}

				setLocalSections((prev) => {
					if (!prev) return prev;
					return moveSection(prev, source, target);
				});
				return;
			}

			const isTaskTarget = isSortable(target);
			const isContainerTarget = target.id?.toString().endsWith("-tasks") || target.type === "taskContainer";

			if (!isTaskTarget && !isContainerTarget) {
				return;
			}

			setLocalSections((prev) => {
				if (!prev) return prev;
				return moveTask(prev, source, target);
			});
		},
		[setLocalSections]
	);

	const onDragEnd = useCallback<NonNullable<DragDropEventHandlers["onDragEnd"]>>(
		async (event) => {
			if (event.canceled) {
				return;
			}

			const { source } = event.operation;

			if (!source || !isSortable(source)) {
				return;
			}

			if (!localSections) return;

			// Handle section dropping
			if (source.type === "taskSection") {
				const originalIndex = sections?.findIndex((section) => taskGroupId(section) === source.id) ?? -1;
				const newIndex = localSections.findIndex((section) => taskGroupId(section) === source.id);

				if (originalIndex === -1 || newIndex === -1 || originalIndex === newIndex) {
					setLocalSections(null);
					return;
				}

				const prevSection = newIndex > 0 ? localSections[newIndex - 1] : undefined;
				const nextSection = newIndex < localSections.length - 1 ? localSections[newIndex + 1] : undefined;

				const r = await setSectionOrder(source.id.toString(), {
					previousOrderKey: prevSection?.group_type === "sections" ? prevSection.section_order_key : undefined,
					nextOrderKey: nextSection?.group_type === "sections" ? nextSection.section_order_key : undefined
				});

				const currentSections = localSections;
				setLocalSections(null);

				r.match(
					(_) => {
						queryClient.setQueryData(queryKey, () => currentSections);
					},
					(err) => {
						toast.error((err as Record<string, any>).message ?? err);
					}
				);

				return;
			}

			// Handle task dropping
			const originalGroup = sections?.find((group) => group.tasks?.some((task) => task.task_id === source.id));
			const newGroup = localSections.find((group) => group.tasks?.some((task) => task.task_id === source.id));
			const taskIndex = newGroup?.tasks?.findIndex((task) => task.task_id === source.id) ?? -1;
			const prevTask = taskIndex > -1 ? newGroup?.tasks?.[taskIndex - 1] : undefined;
			const nextTask = taskIndex > -1 ? newGroup?.tasks?.[taskIndex + 1] : undefined;

			if (!newGroup || taskIndex === -1) {
				return;
			}

			const newGroupId = taskGroupId(newGroup);
			const crossGroup = !originalGroup || newGroupId !== taskGroupId(originalGroup);

			if (!crossGroup) {
				const originalIndex = originalGroup?.tasks?.findIndex((task) => task.task_id === source.id) ?? -1;
				if (originalIndex === taskIndex) {
					setLocalSections(null);
					return;
				}
			}

			// The group of tasks without a status, assignee or field option has none
			// to set, so a task can't be moved into it.
			// TODO make the unsetting of a status, assignee and field option possible
			if (groupIsProperty && crossGroup) {
				if (newGroupId === NO_GROUP_ID) {
					setLocalSections(null);
					toast.error(t(`group.cannot-clear-${groupedBy}`));
					return;
				}

				// A due bucket is the window a task's due date falls in, so dropping a
				// task in one puts it on the first day that window covers. Overdue is the
				// one bucket that runs open ended into the past and has no day to set.
				// The buckets of a date field work the same way.
				const dueFrom = newGroup.group_type === "due" || newGroup.group_type === "date" ? newGroup.due_from : undefined;

				if (groupedBy === "due" && !dueFrom) {
					setLocalSections(null);
					toast.error(t("group.cannot-set-due-overdue"));
					return;
				}

				if (newGroup.group_type === "date" && !dueFrom) {
					setLocalSections(null);
					toast.error(t("group.cannot-set-date-earlier"));
					return;
				}

				const taskId = source.id as string;
				const setGroupOnTask = () => {
					switch (groupedBy) {
						case "status":
							return setStatus(newGroupId, associatedId, taskId);
						case "due":
							return setDue({ start: dueFrom ? new Date(dueFrom) : undefined }, taskId);
						case "field": {
							// A date field holding a range takes its date as the start of one.
							const date = groupField?.field_config?.range ? { start: dueFrom } : dueFrom;
							return setField(filters.grouping!.fieldId!, newGroup.group_type === "date" ? date : newGroupId, associatedId, taskId);
						}
						default:
							return setAssignee(newGroupId, taskId);
					}
				};

				const result = await setGroupOnTask();

				if (result.isErr()) {
					setLocalSections(null);
					toast.error((result.error as Record<string, any>).message ?? result.error);
					return;
				}
			}

			const r = await setOrder(
				{
					previousOrderKey: prevTask?.task_association_order_key,
					nextOrderKey: nextTask?.task_association_order_key,
					associatedId,
					newSectionId: crossGroup && !groupIsProperty ? newGroupId : undefined
				},
				source.id as string
			);

			const currentSections = localSections;
			setLocalSections(null);

			r.match(
				(_) => {
					queryClient.setQueryData(queryKey, () => currentSections);
					// The moved task still holds the value of the group it came from.
					if (groupedBy === "field" && crossGroup) queryClient.invalidateQueries({ queryKey });
				},
				(err) => {
					toast.error((err as Record<string, any>).message ?? err);

					// The task is no longer part of this context, so our data is stale
					if ((err as Record<string, any>).error === "task-association-not-found") queryClient.refetchQueries({ queryKey });
				}
			);
		},
		[localSections, associatedId, setOrder, setField, groupedBy, groupIsProperty, filters.grouping?.fieldId, groupField]
	);

	return {
		onDragStart,
		onDragOver,
		onDragEnd,
		sections: displaySections,
		dragDisabled,
		queryKey,
		isFetching
	};
};

export default useTaskDndHandlers;
