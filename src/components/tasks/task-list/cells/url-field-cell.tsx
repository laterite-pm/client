// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { CustomField } from "@/lib/common/server/entity-types";
import { ExternalLink } from "lucide-react";

interface TaskListUrlFieldCellProps {
	task: TaskSection["tasks"][number];
	field: CustomField;
	width: string;
	className: string;
	/** Null clears the field. */
	onChange?: (value: string | null) => void;
}

export const TaskListUrlFieldCell: React.FC<TaskListUrlFieldCellProps> = ({ task, field, width, className, onChange }) => {
	const value = task.fields?.[field.field_id];
	const url = typeof value === "string" ? value : "";

	return (
		<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
			<input
				key={url}
				defaultValue={url}
				className={cn("w-full min-w-0 bg-transparent text-sm outline-none", task.task_closed && "opacity-50")}
				onKeyDown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						e.currentTarget.blur();
					} else if (e.key === "Escape") {
						e.preventDefault();
						e.currentTarget.value = url;
						e.currentTarget.blur();
					}
				}}
				onBlur={(e) => {
					let entered = e.currentTarget.value.trim();
					// The server only takes urls with a scheme.
					if (entered && !entered.startsWith("http://") && !entered.startsWith("https://")) entered = `https://${entered}`;
					if (entered !== url) onChange?.(entered || null);
				}}
			/>

			{url && (
				<a href={url} target="_blank" rel="noreferrer" className="text-foreground-muted hover:text-foreground ms-2 shrink-0">
					<ExternalLink className="size-3.5" />
				</a>
			)}
		</div>
	);
};
