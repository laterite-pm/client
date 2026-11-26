// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { CustomField } from "@/lib/common/server/entity-types";

interface TaskListTextFieldCellProps {
	task: TaskSection["tasks"][number];
	field: CustomField;
	width: string;
	className: string;
	/** Null clears the field. */
	onChange?: (value: string | null) => void;
}

export const TaskListTextFieldCell: React.FC<TaskListTextFieldCellProps> = ({ task, field, width, className, onChange }) => {
	const value = task.fields?.[field.field_id];
	const text = typeof value === "string" ? value : "";

	return (
		<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
			<input
				key={text}
				defaultValue={text}
				className={cn("w-full min-w-0 bg-transparent text-sm outline-none", task.task_closed && "opacity-50")}
				onKeyDown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						e.currentTarget.blur();
					} else if (e.key === "Escape") {
						e.preventDefault();
						e.currentTarget.value = text;
						e.currentTarget.blur();
					}
				}}
				onBlur={(e) => {
					if (e.currentTarget.value.trim() !== text) onChange?.(e.currentTarget.value.trim() || null);
				}}
			/>
		</div>
	);
};
