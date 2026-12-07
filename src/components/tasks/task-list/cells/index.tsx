// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { useTaskList } from "../context";
import { useTranslation } from "react-i18next";
import { cn, maxLength } from "@/lib/common/utils";
import { lexicalToPlainText } from "@/lib/common/editor/format";
import { formatDate } from "@/lib/common/dates";
import { ChevronRight, ListTree, MessagesSquare } from "lucide-react";
import { DateRange } from "react-day-picker";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Checkbox } from "@/components/ui/checkbox";
import { TaskListAssigneeCell } from "./assignee-cell";
import { TaskListDueCell } from "./due-cell";
import { TaskListStatusCell } from "./status-cell";
import { TaskListFieldCell } from "./field-cell";
import { TaskListCreatorCell } from "./creator-cell";

interface TaskListCellsProps {
	task: TaskSection["tasks"][number];
	associationType: TaskAssociationType;
	associatedId: string | undefined;
	/** Shown in the leading cell of the sheet style when checkboxes are off. */
	rowNumber?: number;
	/** Indentation level of a subtask. */
	depth?: number;
	/** Drops the opaque cell backgrounds, so the drag preview stays translucent. */
	preview?: boolean;
	titleRef?: React.Ref<HTMLSpanElement>;
	expanded?: boolean;
	onExpandedChange?: (expanded: boolean) => void;
	onTitleSubmit?: (element: HTMLElement) => void;
	onClosedChange?: (closed: boolean) => void;
	onAssigneeChange?: (userId: string) => void;
	onDueChange?: (range: DateRange) => void;
	onStatusChange?: (statusId: string) => void;
	/** `value` matches the type of the field, null clears it. */
	onFieldChange?: (fieldId: string, value: unknown) => void;
	/** Sections the task can be moved to, the move button is hidden without them. */
	sections?: TaskSection[];
	sectionId?: string;
	onMoveToSection?: (section: TaskSection) => void;
}

export const TaskListCells: React.FC<TaskListCellsProps> = ({
	task,
	associationType,
	associatedId,
	rowNumber,
	depth,
	preview,
	titleRef,
	expanded,
	onExpandedChange,
	onTitleSubmit,
	onClosedChange,
	onAssigneeChange,
	onDueChange,
	onStatusChange,
	onFieldChange,
	sections,
	sectionId,
	onMoveToSection
}) => {
	const { columns, fields, displayStyle, compact, showCheckboxes } = useTaskList();
	const { t } = useTranslation("tasks");
	const muted = !!task.task_closed;

	const sharedColumnClasses = cn(
		"flex items-center overflow-hidden border border-transparent border-r-border px-4 hover:border hover:border-foreground-muted/50",
		displayStyle === "sheet" && "hover:border-primary hover:inset-ring-1 hover:inset-ring-primary",
		muted && "bg-background-surface",
		!compact && "py-2"
	);

	const checkbox = (
		<Checkbox
			checked={muted}
			className={cn("shrink-0", displayStyle !== "sheet" && "mt-1 mr-2")}
			onClick={(e) => e.stopPropagation()}
			onCheckedChange={(checked) => onClosedChange?.(checked === true)}
		/>
	);

	return (
		<>
			{displayStyle === "sheet" && (
				<div
					className={cn(
						"text-foreground-muted border-border text-2xs sticky left-0 z-10 flex w-12 shrink-0 items-center justify-center border-r tabular-nums",
						!preview && "bg-background-surface"
					)}
				>
					{showCheckboxes ? checkbox : rowNumber}
				</div>
			)}

			<div
				className={cn(
					"group-hover:bg-background-elevated border-border sticky left-0 z-10 flex items-start justify-between overflow-hidden border-r pr-4",
					!preview && "bg-background",
					displayStyle === "sheet" ? "left-12 py-1.5 pl-3" : "py-2",
					displayStyle === "boxed" && "pl-4",
					displayStyle === "open" && (showCheckboxes ? "pl-4" : "pl-9"),
					muted && "bg-background-surface"
				)}
				style={{ width: "var(--task-list-column-task)", minWidth: "var(--task-list-column-task)" }}
			>
				{!!depth && <div className="shrink-0" style={{ width: depth * 28 }} />}

				{showCheckboxes && displayStyle !== "sheet" && checkbox}

				<div className={cn("flex min-w-0 grow flex-col", muted && "opacity-50")}>
					<div className="-mx-1 max-w-[95%] text-sm leading-6 font-medium wrap-break-word">
						<span
							key={task.task_name}
							ref={titleRef}
							onClick={(e) => e.stopPropagation()}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									e.currentTarget.blur();
								} else if (e.key === "Escape") {
									e.preventDefault();
									e.currentTarget.textContent = task.task_name ?? null;
									e.currentTarget.blur();
								}
							}}
							onFocus={(e) => (e.currentTarget.spellcheck = true)}
							onBlur={(e) => {
								e.currentTarget.spellcheck = false;
								onTitleSubmit?.(e.currentTarget);
							}}
							contentEditable
							spellCheck={false}
							suppressContentEditableWarning
							className="focus:bg-background focus:ring-primary/40 w-max max-w-full cursor-text rounded box-decoration-clone px-1 outline-none focus:block focus:ring-2"
						>
							{task.task_name}
						</span>
					</div>

					{!compact && <span className="text-foreground-muted/80 line-clamp-1 text-xs empty:hidden">{maxLength(lexicalToPlainText(task.task_description), 120)}</span>}
				</div>

				<div className="relative -me-2 flex h-6 shrink-0 items-center gap-1">
					{!!sections?.length && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
								<Button
									variant="ghost"
									size="icon-xs"
									className="bg-background-elevated hover:bg-background data-popup-open:bg-background absolute top-0 right-full me-1 translate-x-4 opacity-0 shadow-[-6px_0_6px_var(--color-background-elevated)] transition-all group-hover:translate-x-0 group-hover:opacity-100 data-popup-open:translate-x-0 data-popup-open:opacity-100 data-popup-open:shadow-[-6px_0_6px_var(--color-background)]"
									icon="arrow-up-down"
								/>
							</DropdownMenuTrigger>

							<DropdownMenuContent align="end" className="w-56" onClick={(e) => e.stopPropagation()}>
								<DropdownMenuGroup>
									<DropdownMenuLabel>{t("move-to-section")}</DropdownMenuLabel>

									{sections.map((section) => (
										<DropdownMenuItem key={section.section_id} onClick={() => onMoveToSection?.(section)} disabled={sectionId === section.section_id}>
											<span className="bg-foreground-muted/40 h-4 w-1 shrink-0 rounded" style={{ backgroundColor: section.section_color }} />
											<span className="truncate">{section.section_name || t("section.untitled")}</span>
										</DropdownMenuItem>
									))}
								</DropdownMenuGroup>
							</DropdownMenuContent>
						</DropdownMenu>
					)}

					{!!task.subtask_count && (
						<Button
							variant="ghost"
							size="xs"
							className={cn("hover:bg-background text-2xs shrink-0 px-1", muted && "opacity-50")}
							contentClassName="gap-1"
							aria-expanded={expanded}
							onClick={(e) => {
								e.stopPropagation();
								onExpandedChange?.(!expanded);
							}}
						>
							<ListTree /> {task.subtask_count}
							<ChevronRight className={cn("transition-transform duration-200", expanded && "rotate-90")} />
						</Button>
					)}

					{!!task.comment_count && (
						<span className={cn("text-2xs me-2 flex h-6 shrink-0 items-center gap-1", muted && "opacity-50")}>
							<MessagesSquare size={12} /> {task.comment_count}
						</span>
					)}
				</div>
			</div>

			{columns.map((column) => {
				if (column.type === "field") {
					return (
						<TaskListFieldCell
							key={column.field_id}
							task={task}
							field={fields?.find((field) => field.field_id === column.field_id)}
							width={`var(--task-list-column-${column.field_id})`}
							className={sharedColumnClasses}
							onChange={(value) => onFieldChange?.(column.field_id, value)}
						/>
					);
				}

				if (column.type === "assignee") {
					return (
						<TaskListAssigneeCell key={column.type} task={task} width="var(--task-list-column-assignee)" className={sharedColumnClasses} onChange={onAssigneeChange} />
					);
				}

				if (column.type === "due") {
					return <TaskListDueCell key={column.type} task={task} width="var(--task-list-column-due)" className={sharedColumnClasses} onChange={onDueChange} />;
				}

				if (column.type === "creator") {
					return <TaskListCreatorCell key={column.type} task={task} width="var(--task-list-column-creator)" className={sharedColumnClasses} />;
				}

				if (column.type === "created") {
					return (
						<div key={column.type} className={sharedColumnClasses} style={{ width: "var(--task-list-column-created)", minWidth: "var(--task-list-column-created)" }}>
							{task.task_created && <span className={cn("truncate text-xs", muted && "opacity-50")}>{formatDate(task.task_created)}</span>}
						</div>
					);
				}

				return (
					<TaskListStatusCell
						key={column.type}
						task={task}
						width="var(--task-list-column-status)"
						className={sharedColumnClasses}
						associationType={associationType}
						associatedId={associatedId}
						onChange={onStatusChange}
					/>
				);
			})}
		</>
	);
};
