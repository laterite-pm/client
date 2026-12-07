// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { CustomField } from "@/lib/common/server/entity-types";
import { TaskListTextFieldCell } from "./text-field-cell";
import { TaskListUrlFieldCell } from "./url-field-cell";
import { TaskListNumberFieldCell } from "./number-field-cell";
import { TaskListDateFieldCell } from "./date-field-cell";
import { TaskListCheckboxFieldCell } from "./checkbox-field-cell";
import { TaskListSelectFieldCell } from "./select-field-cell";
import { TaskListTagsFieldCell } from "./tags-field-cell";

interface TaskListFieldCellProps {
	task: TaskSection["tasks"][number];
	/** Without the field the cell stays empty, as it is while the fields are still loading. */
	field: CustomField | undefined;
	width: string;
	className: string;
	/** `value` matches the type of the field, null clears it. */
	onChange?: (value: unknown) => void;
}

/** Renders the cell of a custom field by its type. */
export const TaskListFieldCell: React.FC<TaskListFieldCellProps> = ({ task, field, width, className, onChange }) => {
	if (field?.field_type === "text") return <TaskListTextFieldCell task={task} field={field} width={width} className={className} onChange={onChange} />;
	if (field?.field_type === "url") return <TaskListUrlFieldCell task={task} field={field} width={width} className={className} onChange={onChange} />;
	if (field?.field_type === "number") return <TaskListNumberFieldCell task={task} field={field} width={width} className={className} onChange={onChange} />;
	if (field?.field_type === "date") return <TaskListDateFieldCell task={task} field={field} width={width} className={className} onChange={onChange} />;
	if (field?.field_type === "checkbox") return <TaskListCheckboxFieldCell task={task} field={field} width={width} className={className} onChange={onChange} />;
	if (field?.field_type === "select") return <TaskListSelectFieldCell task={task} field={field} width={width} className={className} onChange={onChange} />;
	if (field?.field_type === "tags") return <TaskListTagsFieldCell task={task} field={field} width={width} className={className} onChange={onChange} />;

	return <div className={className} style={{ width, minWidth: width }} />;
};
