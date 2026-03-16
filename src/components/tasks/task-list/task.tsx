// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { toast } from "sonner";
import { useTaskList } from "./context";
import { useTask } from "@/lib/common/tasks/usetask";
import { cn, focusAndSelectElement } from "@/lib/common/utils";
import { memo, useEffect, useRef, useState } from "react";
import { pointerIntersection } from "@dnd-kit/collision";
import { useSortable } from "@dnd-kit/react/sortable";
import { TaskContextMenu } from "../task-context-menu";
import { useTaskActions } from "../actions";
import { useGlobalDialogActions } from "@/context/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { GripVertical } from "lucide-react";
import { DateRange } from "react-day-picker";
import { TaskListCells } from "./cells";
import { TaskListSubtasks } from "./subtasks";

interface TaskListTaskProps {
	task: TaskSection["tasks"][number];
	sectionId: string;
	index: number;
	dragDisabled: boolean;
}

export const TaskListTask = memo<TaskListTaskProps>(({ task, sectionId, index, dragDisabled }) => {
	const { associatedId, associationType, queryKey, displayStyle } = useTaskList();
	const wasDragged = useRef(false);
	const titleRef = useRef<HTMLSpanElement>(null);
	const queryClient = useQueryClient();
	const { setTaskSheet } = useGlobalDialogActions();
	const { setStatus, setDue, setClosed, setField } = useTask(task.task_id);
	const { sections, submitTitle, setTaskAssignee, moveToSection } = useTaskActions({ task, sectionId, queryKey, associatedId });
	const [expanded, setExpanded] = useState(false);

	const { ref, isDragging } = useSortable({
		// A task that can't be dragged may be on screen in several groups, and a sortable id has to be unique.
		id: dragDisabled ? `${sectionId}-${task.task_id}` : task.task_id,
		group: sectionId,
		accept: "task",
		type: "task",
		index,
		disabled: dragDisabled,
		collisionDetector: pointerIntersection,
		transition: {
			duration: 100,
			easing: "ease-out"
		}
	});

	useEffect(() => {
		if (isDragging) wasDragged.current = true;
	}, [isDragging]);

	const setTaskStatus = async (statusId: string) => {
		const result = await setStatus(statusId, associatedId, task.task_id);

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

	const setTaskClosed = async (closed: boolean) => {
		const result = await setClosed(closed);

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

	const setTaskField = async (fieldId: string, value: unknown) => {
		const result = await setField(fieldId, value, associatedId);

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

	const setTaskDue = async (range: DateRange) => {
		const result = await setDue({ start: range.from, end: range.to });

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

	return (
		<>
			<TaskContextMenu
				onRename={() => focusAndSelectElement(titleRef.current)}
				taskId={task.task_id}
				associatedId={associatedId}
				associationType={associationType}
				sections={sections}
				sectionId={sectionId}
				onMoveToSection={moveToSection}
			>
				<div
					onClick={() => {
						if (!wasDragged.current) setTaskSheet({ open: true, taskId: task.task_id, associatedId, associationType });
						wasDragged.current = false;
					}}
					ref={ref}
					className={cn(
						"hover:bg-background-elevated group relative flex cursor-pointer flex-row first:border-t",
						displayStyle === "open" && "px-7 last:border-b",
						isDragging ? "border-primary border-t border-b opacity-20" : null,
						task.task_closed && "bg-background-surface"
					)}
				>
					{!dragDisabled && (
						<div
							className={cn(
								"text-foreground-muted active:text-primary hover:text-primary absolute left-0 z-30 flex h-full items-center opacity-0 transition-opacity group-hover:opacity-100",
								displayStyle === "open" ? "ps-4" : "ps-px"
							)}
						>
							<GripVertical size={14} />
						</div>
					)}

					<TaskListCells
						task={task}
						associationType={associationType}
						associatedId={associatedId}
						rowNumber={index + 1}
						titleRef={titleRef}
						expanded={expanded}
						onExpandedChange={setExpanded}
						onTitleSubmit={submitTitle}
						onClosedChange={setTaskClosed}
						onAssigneeChange={setTaskAssignee}
						onDueChange={setTaskDue}
						onStatusChange={setTaskStatus}
						onFieldChange={setTaskField}
						sections={sections}
						sectionId={sectionId}
						onMoveToSection={moveToSection}
					/>
				</div>
			</TaskContextMenu>

			{expanded && !isDragging && !!task.subtask_count && <TaskListSubtasks parentId={task.task_id} depth={1} />}
		</>
	);
});
TaskListTask.displayName = "TaskListTask";
