// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useMemo } from "react";
import { DateRange } from "react-day-picker";
import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { CustomField } from "@/lib/common/server/entity-types";
import { CalendarPlus } from "lucide-react";
import { formatDate } from "@/lib/common/dates";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DatePicker } from "@/components/ui/datepicker";

interface TaskListDateFieldCellProps {
	task: TaskSection["tasks"][number];
	field: CustomField;
	width: string;
	className: string;
	/** An ISO timestamp, or a `start` and `end` pair of them when the field holds a range. Null clears the field. */
	onChange?: (value: string | { start: string; end: string | null } | null) => void;
}

export const TaskListDateFieldCell: React.FC<TaskListDateFieldCellProps> = ({ task, field, width, className, onChange }) => {
	const value = task.fields?.[field.field_id];
	// Only an object when the field holds a range.
	const range = typeof value === "object" ? (value as { start: string; end: string | null } | null) : null;
	// Kept stable, the picker resets to its default value whenever that changes.
	const pickedRange = useMemo<DateRange>(
		() => ({ from: range?.start ? new Date(range.start) : undefined, to: range?.end ? new Date(range.end) : undefined }),
		[range?.start, range?.end]
	);

	if (field.field_config?.range) {
		return (
			<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
				<DatePicker
					mode="range"
					defaultValue={pickedRange}
					onSelect={(picked) => onChange?.(picked.from ? { start: picked.from.toISOString(), end: picked.to ? picked.to.toISOString() : null } : null)}
				>
					<div className={cn("flex h-full w-full items-center", task.task_closed && "opacity-50")}>
						{range?.start ? (
							<span className="text-xs">{formatDate(range.start, range.end)}</span>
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
	}

	return (
		<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
			<DatePicker defaultValue={typeof value === "string" ? new Date(value) : undefined} onSelect={(date) => onChange?.(date ? date.toISOString() : null)}>
				<div className={cn("flex h-full w-full items-center", task.task_closed && "opacity-50")}>
					{typeof value === "string" ? (
						<span className="text-xs">{formatDate(value)}</span>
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
