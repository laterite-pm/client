// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { useMemo } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Calendar, CalendarPlus } from "lucide-react";
import { determineDueDateColor, formatDate } from "@/lib/common/dates";
import { DatePicker } from "@/components/ui/datepicker";
import { DateRange } from "react-day-picker";

interface TaskListDueCellProps {
	task: TaskSection["tasks"][number];
	width: string;
	className: string;
	onChange?: (range: DateRange) => void;
}

export const TaskListDueCell: React.FC<TaskListDueCellProps> = ({ task, width, className, onChange }) => {
	const due = useMemo<DateRange>(
		() => ({
			from: task.task_due_start ? new Date(task.task_due_start) : undefined,
			to: task.task_due_end ? new Date(task.task_due_end) : undefined
		}),
		[task.task_due_start, task.task_due_end]
	);

	return (
		<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
			<DatePicker mode="range" defaultValue={due} onSelect={onChange}>
				<div className={cn("flex h-full w-full items-center", task.task_closed && "opacity-50")}>
					{!!task.task_due_start ? (
						<div className={cn("flex items-center gap-1 text-xs", determineDueDateColor(task.task_due_start, task.task_due_end))}>
							<Calendar size={12} /> {formatDate(task.task_due_start, task.task_due_end, { year: false, weekday: true })}
						</div>
					) : (
						<Avatar className="border-input-border size-7 cursor-pointer border border-dashed text-xs">
							<AvatarFallback className="bg-transparent">
								<CalendarPlus className="text-foreground-muted size-3" />
							</AvatarFallback>
						</Avatar>
					)}
				</div>
			</DatePicker>
		</div>
	);
};
