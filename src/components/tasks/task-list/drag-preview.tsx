// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { useTaskList } from "./context";
import { cn } from "@/lib/common/utils";
import { GripVertical } from "lucide-react";
import { TaskListCells } from "./cells";

interface TaskListItemDragPreviewProps {
	task: TaskSection["tasks"][number];
}

export const TaskListItemDragPreview: React.FC<TaskListItemDragPreviewProps> = ({ task }) => {
	const { associatedId, associationType, displayStyle } = useTaskList();

	return (
		<div
			inert
			className={cn(
				"bg-background/60 shadow-shadow relative flex flex-row border shadow-xl backdrop-blur",
				displayStyle === "open" && "px-7",
				displayStyle === "boxed" && "rounded-lg",
				task.task_closed && "bg-background-surface/60"
			)}
		>
			<div className={cn("text-primary absolute left-0 z-30 flex h-full items-center", displayStyle === "open" ? "ps-4" : "ps-px")}>
				<GripVertical size={14} />
			</div>

			<TaskListCells preview task={task} associationType={associationType} associatedId={associatedId} />
		</div>
	);
};
