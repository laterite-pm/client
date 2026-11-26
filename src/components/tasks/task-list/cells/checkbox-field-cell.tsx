// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { CustomField } from "@/lib/common/server/entity-types";
import { Checkbox } from "@/components/ui/checkbox";

interface TaskListCheckboxFieldCellProps {
	task: TaskSection["tasks"][number];
	field: CustomField;
	width: string;
	className: string;
	onChange?: (value: boolean) => void;
}

export const TaskListCheckboxFieldCell: React.FC<TaskListCheckboxFieldCellProps> = ({ task, field, width, className, onChange }) => (
	<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
		<Checkbox checked={task.fields?.[field.field_id] === true} onCheckedChange={(checked) => onChange?.(checked === true)} />
	</div>
);
