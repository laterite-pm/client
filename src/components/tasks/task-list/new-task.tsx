// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { taskListColumnId } from ".";
import { useTaskList } from "./context";
import { cn, focusAndSelectElement } from "@/lib/common/utils";
import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";

interface TaskListNewTaskProps {
	onSubmit: (title: string | undefined) => void;
}

export const TaskListNewTask: React.FC<TaskListNewTaskProps> = ({ onSubmit }) => {
	const { columns, displayStyle, showCheckboxes } = useTaskList();
	const titleRef = useRef<HTMLParagraphElement>(null);
	const [title, setTitle] = useState<string>();
	const { t } = useTranslation("tasks");

	useEffect(() => {
		focusAndSelectElement(titleRef.current);
	}, []);

	return (
		<div className={cn("bg-background flex flex-row first:border-t", displayStyle === "open" && "px-7 last:border-b")}>
			{displayStyle === "sheet" && (
				<div className="bg-background-surface border-border sticky left-0 z-10 flex w-12 shrink-0 items-center justify-center border-r">
					{showCheckboxes && <Checkbox disabled />}
				</div>
			)}

			<div
				className={cn(
					"border-border bg-background sticky left-0 z-10 flex overflow-hidden border-r pr-4",
					displayStyle === "sheet" ? "left-12 py-1.5 pl-3" : "py-2",
					displayStyle === "boxed" && "pl-4",
					displayStyle === "open" && (showCheckboxes ? "pl-4" : "pl-9")
				)}
				style={{ width: "var(--task-list-column-task)", minWidth: "var(--task-list-column-task)" }}
			>
				{showCheckboxes && displayStyle !== "sheet" && <Checkbox disabled className="mt-0.5 mr-2 shrink-0" />}

				<div className="relative w-full">
					{!title && <span className="text-foreground-muted pointer-events-none absolute text-sm font-medium select-none">{t("new-task-title-placeholder")}</span>}
					<p
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								event.preventDefault();
								event.currentTarget.blur();
							} else if (event.key === "Escape") {
								event.preventDefault();
								onSubmit(undefined);
							}
						}}
						ref={titleRef}
						suppressContentEditableWarning
						className="w-full rounded text-left text-sm font-medium outline-none"
						onBlur={() => onSubmit(title)}
						contentEditable
						onInput={(event) => setTitle(event.currentTarget.textContent ?? undefined)}
					/>
				</div>
			</div>
			{columns.map((column) => (
				<div
					key={taskListColumnId(column)}
					className="border-border border-r"
					style={{ width: `var(--task-list-column-${taskListColumnId(column)})`, minWidth: `var(--task-list-column-${taskListColumnId(column)})` }}
				/>
			))}
		</div>
	);
};
