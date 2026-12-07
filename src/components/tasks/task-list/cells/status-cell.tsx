// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { cn } from "@/lib/common/utils";
import { StatusSelect } from "@/components/ui/status-select";

interface TaskListStatusCellProps {
	task: TaskSection["tasks"][number];
	width: string;
	className: string;
	associationType: TaskAssociationType;
	associatedId: string | undefined;
	onChange?: (statusId: string) => void;
}

export const TaskListStatusCell: React.FC<TaskListStatusCellProps> = ({ task, width, className, associationType, associatedId, onChange }) => (
	<div className={cn(className, "px-0")} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
		{associatedId && (
			<StatusSelect
				defaultSelected={task.task_association_status}
				onChange={(s) => onChange?.(s.status_id)}
				type="task"
				associationType={associationType === "project" ? "project" : undefined}
				associatedId={associationType === "project" ? associatedId : undefined}
				triggerClassName={cn("h-full w-full px-4", !task.task_association_status && task.task_closed && "opacity-50")}
			/>
		)}
	</div>
);
