// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { UserSelect } from "@/components/ui/user-select";
import { Avatar, AvatarFallback, UserAvatar } from "@/components/ui/avatar";
import { UserPlus } from "lucide-react";

interface TaskListAssigneeCellProps {
	task: TaskSection["tasks"][number];
	width: string;
	className: string;
	onChange?: (userId: string) => void;
}

export const TaskListAssigneeCell: React.FC<TaskListAssigneeCellProps> = ({ task, width, className, onChange }) => (
	<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
		<UserSelect tooltipText="tasks:set-assignee" onChange={onChange}>
			<div className={cn("flex h-full w-full min-w-0 items-center", task.task_closed && "opacity-50")}>
				{task.user_id ? (
					<div className="flex min-w-0 items-center gap-2">
						<UserAvatar className="size-7 shrink-0" user_id={task.user_id} first_name={task.first_name} last_name={task.last_name} />

						<span className="block min-w-0 truncate text-sm">
							{task.first_name} {task.last_name}
						</span>
					</div>
				) : (
					<Avatar className="border-input-border size-7 cursor-pointer border border-dashed text-xs">
						<AvatarFallback className="bg-transparent">
							<UserPlus className="text-foreground-muted size-3" />
						</AvatarFallback>
					</Avatar>
				)}
			</div>
		</UserSelect>
	</div>
);
