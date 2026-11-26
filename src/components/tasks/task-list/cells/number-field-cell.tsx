// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { CustomField } from "@/lib/common/server/entity-types";

interface TaskListNumberFieldCellProps {
	task: TaskSection["tasks"][number];
	field: CustomField;
	width: string;
	className: string;
	/** Null clears the field. */
	onChange?: (value: number | null) => void;
}

export const TaskListNumberFieldCell: React.FC<TaskListNumberFieldCellProps> = ({ task, field, width, className, onChange }) => {
	const value = task.fields?.[field.field_id];

	return (
		<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
			<input
				key={typeof value === "number" ? value : ""}
				type="number"
				defaultValue={typeof value === "number" ? value : ""}
				className={cn("w-full min-w-0 bg-transparent text-sm outline-none", task.task_closed && "opacity-50")}
				onKeyDown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						e.currentTarget.blur();
					} else if (e.key === "Escape") {
						e.preventDefault();
						e.currentTarget.value = typeof value === "number" ? `${value}` : "";
						e.currentTarget.blur();
					}
				}}
				onBlur={(e) => {
					if (e.currentTarget.value === "") {
						if (typeof value === "number") onChange?.(null);
					} else if (!Number.isNaN(e.currentTarget.valueAsNumber) && e.currentTarget.valueAsNumber !== value) {
						onChange?.(e.currentTarget.valueAsNumber);
					}
				}}
			/>
		</div>
	);
};
