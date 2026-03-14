// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Fragment, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Calendar, CalendarPlus, ChartSpline, LucideIcon, Plus, UserRound, UserRoundPen, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TaskFilterEntry, TaskFilters, TaskOrderColumn, TaskOrdering } from "@/components/tasks/query";
import { TaskListProvider, useTaskList } from "./context";
import { TaskListSection } from "./section";
import { TaskListTask } from "./task";
import { TaskListItemDragPreview } from "./drag-preview";
import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import useTaskDndHandlers, { sensors } from "../dnd-handlers";
import { ResizableHeader } from "./heading";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { taskGroupId, TaskGroup, TaskGrouping } from "@/lib/common/tasks/groups";
import { TaskFilterBar } from "../filters";
import TaskListSectionPlaceholder, { TaskListSectionSkeleton } from "./section-placeholder";
import { Button } from "@/components/ui/button";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/common/utils";
import { UserSettings } from "@/lib/common/server/entity-types";
import { fieldTypeIcons } from "@/components/projects/fields/fields-list";

export type ColumnWidths = Record<string, number>;
export type TaskListColumnType = "assignee" | "due" | "status" | "creator" | "created";
export type TaskListColumn = { type: TaskListColumnType } | { type: "field"; field_id: string };

export const taskListColumnId = (column: TaskListColumn) => (column.type === "field" ? column.field_id : column.type);

const taskListColumnTypes: TaskListColumnType[] = ["assignee", "due", "status", "creator", "created"];

const columnIcons: Record<TaskListColumnType, LucideIcon> = {
	assignee: UserRound,
	due: Calendar,
	status: ChartSpline,
	creator: UserRoundPen,
	created: CalendarPlus
};

/**
 * How the list draws its sections: `sheet` as one continuous spreadsheet grid,
 * `boxed` with every section in its own box and `open` as an open table with
 * space between the sections.
 */
export type TaskListDisplayStyle = NonNullable<UserSettings["task-list-display-style"]>;

const minColumnWidths: Record<TaskListColumnType, number> = {
	assignee: 150,
	due: 160,
	status: 120,
	creator: 150,
	created: 140
};

const minFieldColumnWidth = 120;
const headerCellClass = "text-foreground-muted border-border border-r px-4 py-3 text-left text-xs font-medium tracking-wider uppercase";

interface TaskListProps {
	associatedId: string;
	associationType: TaskAssociationType;
	filters: TaskFilters;
	columns: TaskListColumn[];
	onColumnsChange: (columns: TaskListColumn[]) => void;
	onSearch: (term: string) => void;
	onGroupingChange: (grouping: TaskGrouping) => void;
	onOrderingChange: (ordering: TaskOrdering[]) => void;
	onFilteringChange: (filtering: TaskFilterEntry[]) => void;
	collapsedGroups: string[];
	onCollapsedGroupsChange: (collapsedGroups: string[]) => void;
	onSaveView?: () => void;
	savingView?: boolean;
}

const TaskListView: React.FC<Omit<TaskListProps, "associatedId" | "associationType" | "filters" | "columns">> = ({
	onColumnsChange,
	onSearch,
	onGroupingChange,
	onOrderingChange,
	onFilteringChange,
	collapsedGroups,
	onCollapsedGroupsChange,
	onSaveView,
	savingView
}) => {
	const { t } = useTranslation("tasks");
	const { associatedId, associationType, filters, columns, fields, resizeColumn, displayStyle } = useTaskList();
	const [newTaskRequest, setNewTaskRequest] = useState(0);
	const [sectionPlaceholderPosition, setSectionPlaceholderPosition] = useState<number | null>(null);
	const [sectionSkeletonPosition, setSectionSkeletonPosition] = useState<number | null>(null);

	const { sections, dragDisabled, onDragStart, onDragOver, onDragEnd, isFetching } = useTaskDndHandlers({ associatedId, associationType, filters });

	const groupedBySections = filters.grouping?.by === "sections";
	const sectionOrderKey = (group?: TaskGroup) => (group?.group_type === "sections" ? group.section_order_key : undefined);
	const unusedColumnTypes = taskListColumnTypes.filter((type) => !columns.some((column) => column.type === type));
	const unusedFields = (fields ?? []).filter((field) => !columns.some((column) => column.type === "field" && column.field_id === field.field_id));

	// Sorts on just this column: ascending first, then descending, then back to the default order.
	const sortBy = (column: TaskOrderColumn) => {
		const direction = filters.ordering?.find((entry) => entry.column === column)?.direction;

		if (direction === "desc") onOrderingChange([]);
		else onOrderingChange([{ column, direction: direction === "asc" ? "desc" : "asc" }]);
	};

	const moveColumn = (from: number, to: number) => {
		const moved = [...columns];
		moved.splice(to, 0, ...moved.splice(from, 1));
		onColumnsChange(moved);
	};

	return (
		<div className="flex h-full flex-col overflow-auto overscroll-none">
			<TaskFilterBar
				associatedId={associatedId}
				associationType={associationType}
				defaultSearchValue={filters.search}
				onSearch={onSearch}
				loading={isFetching}
				onNewTask={() => {
					if (sections?.length) setNewTaskRequest((request) => request + 1);
				}}
				grouping={filters.grouping}
				ordering={filters.ordering}
				filtering={filters.filtering}
				onGroupingChange={onGroupingChange}
				onOrderingChange={onOrderingChange}
				onFilteringChange={onFilteringChange}
				onSaveView={onSaveView}
				savingView={savingView}
			/>

			<DragDropProvider sensors={sensors} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd}>
				<div className="w-full overflow-x-auto overscroll-none pb-10">
					<div
						className="border-border bg-background w-full"
						style={{
							// The columns, the leading cell or side padding of the display style and some spare room to scroll the last column clear of the edge.
							minWidth: `calc(${[
								"var(--task-list-column-task)",
								...columns.map((column) => `var(--task-list-column-${taskListColumnId(column)})`),
								displayStyle === "sheet" ? "48px" : displayStyle === "open" ? "64px" : "58px",
								"160px"
							].join(" + ")})`
						}}
					>
						<div
							className={cn(
								"bg-background-surface border-border sticky top-0 z-30 flex flex-row border-b",
								displayStyle === "open" && "px-8",
								displayStyle === "boxed" && "px-7.25"
							)}
						>
							{displayStyle === "sheet" && <div className="bg-background-surface border-border sticky left-0 z-30 w-12 shrink-0 border-r" />}

							<ResizableHeader
								width="var(--task-list-column-task)"
								minWidth={300}
								onResize={(width) => resizeColumn("task", width)}
								onClick={() => sortBy("name")}
								className={cn(headerCellClass, "bg-background-surface sticky left-0 z-30", displayStyle === "sheet" && "left-12")}
							>
								<span className="flex items-center gap-1">
									Task
									{filters.ordering?.find((entry) => entry.column === "name")?.direction === "asc" && <ArrowUp className="text-primary size-3" />}
									{filters.ordering?.find((entry) => entry.column === "name")?.direction === "desc" && <ArrowDown className="text-primary size-3" />}
								</span>
							</ResizableHeader>

							{columns.map((column, index) => {
								const field = column.type === "field" ? fields?.find((field) => field.field_id === column.field_id) : undefined;

								// A task holds any number of tags, which gives no single value to sort on.
								let orderColumn: TaskOrderColumn | undefined;
								if (column.type === "status") orderColumn = "status";
								if (column.type === "assignee") orderColumn = "assignee";
								if (column.type === "due") orderColumn = "due_end";
								if (field && field.field_type !== "tags") orderColumn = `field.${field.field_id}`;

								const direction = filters.ordering?.find((entry) => entry.column === orderColumn)?.direction;

								return (
									<ContextMenu key={taskListColumnId(column)}>
										<ContextMenuTrigger className="flex">
											<ResizableHeader
												width={`var(--task-list-column-${taskListColumnId(column)})`}
												minWidth={column.type === "field" ? minFieldColumnWidth : minColumnWidths[column.type]}
												onResize={(width) => resizeColumn(taskListColumnId(column), width)}
												onClick={orderColumn ? () => sortBy(orderColumn) : undefined}
												className={`${headerCellClass} relative`}
											>
												<span className="flex items-center gap-1">
													{column.type === "field" ? field?.field_name : t(`columns.types.${column.type}`)}
													{direction === "asc" && <ArrowUp className="text-primary size-3" />}
													{direction === "desc" && <ArrowDown className="text-primary size-3" />}
												</span>
											</ResizableHeader>
										</ContextMenuTrigger>

										<ContextMenuContent className="w-56">
											<ContextMenuItem disabled={index === 0} onClick={() => moveColumn(index, index - 1)}>
												<ArrowLeft />
												{t("columns.move-left")}
											</ContextMenuItem>

											<ContextMenuItem disabled={index === columns.length - 1} onClick={() => moveColumn(index, index + 1)}>
												<ArrowRight />
												{t("columns.move-right")}
											</ContextMenuItem>

											<ContextMenuItem onClick={() => onColumnsChange(columns.filter((existing) => taskListColumnId(existing) !== taskListColumnId(column)))}>
												<X />
												{t("columns.remove")}
											</ContextMenuItem>
										</ContextMenuContent>
									</ContextMenu>
								);
							})}

							{(unusedColumnTypes.length > 0 || unusedFields.length > 0) && (
								<div className="flex items-center px-2">
									<DropdownMenu>
										<DropdownMenuTrigger asChild>
											<Button icon={Plus} size="icon-xs" variant="ghost-muted" aria-label={t("columns.add")} />
										</DropdownMenuTrigger>

										<DropdownMenuContent align="start" className="w-48">
											{unusedColumnTypes.map((type) => {
												const Icon = columnIcons[type];

												return (
													<DropdownMenuItem key={type} onClick={() => onColumnsChange([...columns, { type }])}>
														<Icon />
														{t(`columns.types.${type}`)}
													</DropdownMenuItem>
												);
											})}

											{unusedColumnTypes.length > 0 && unusedFields.length > 0 && <DropdownMenuSeparator />}

											{unusedFields.map((field) => {
												const Icon = fieldTypeIcons[field.field_type];

												return (
													<DropdownMenuItem
														key={field.field_id}
														onClick={() => onColumnsChange([...columns, { type: "field", field_id: field.field_id }])}
													>
														<Icon />
														<span className="truncate">{field.field_name}</span>
													</DropdownMenuItem>
												);
											})}
										</DropdownMenuContent>
									</DropdownMenu>
								</div>
							)}
						</div>

						{sections?.map((group, i) => (
							<Fragment key={taskGroupId(group)}>
								{i === sectionPlaceholderPosition && (
									<TaskListSectionPlaceholder
										onBlur={() => setSectionPlaceholderPosition(null)}
										previousOrderKey={sectionOrderKey(sections[i - 1])}
										nextOrderKey={sectionOrderKey(group)}
										position={i}
										setSectionSkeletonPosition={setSectionSkeletonPosition}
									/>
								)}

								{i === sectionSkeletonPosition && <TaskListSectionSkeleton position={i} />}

								<TaskListSection
									setSectionPlaceholderPosition={setSectionPlaceholderPosition}
									index={i}
									group={group}
									newTaskRequest={i === 0 ? newTaskRequest : undefined}
									collapsed={collapsedGroups.includes(taskGroupId(group))}
									onCollapsedChange={(collapsed) =>
										onCollapsedGroupsChange(
											collapsed ? [...collapsedGroups, taskGroupId(group)] : collapsedGroups.filter((groupId) => groupId !== taskGroupId(group))
										)
									}
								>
									{(group.tasks ?? []).map((task, ti) => (
										<TaskListTask index={ti} key={task.task_id} sectionId={taskGroupId(group)} task={task} dragDisabled={dragDisabled} />
									))}
								</TaskListSection>
							</Fragment>
						))}

						{sections?.length === sectionSkeletonPosition && <TaskListSectionSkeleton position={sections.length} />}

						{sections?.length === sectionPlaceholderPosition && (
							<TaskListSectionPlaceholder
								onBlur={() => setSectionPlaceholderPosition(null)}
								previousOrderKey={sectionOrderKey(sections[sections.length - 1])}
								position={sections.length}
								setSectionSkeletonPosition={setSectionSkeletonPosition}
							/>
						)}

						{groupedBySections && sectionPlaceholderPosition === null && (
							<div
								className={cn(
									"flex h-10",
									displayStyle === "open" && "mt-9 px-7",
									displayStyle === "boxed" && "mt-4 px-7",
									displayStyle === "sheet" && "mt-2 px-1.5"
								)}
							>
								<Button
									variant="ghost-muted"
									className={cn(displayStyle === "boxed" && "border-border h-10 grow justify-start rounded-xl border-dashed px-3")}
									onClick={() => setSectionPlaceholderPosition(sections?.length ?? 0)}
								>
									<Plus className="size-4" />
									{t("new-section")}
								</Button>
							</div>
						)}
					</div>
				</div>

				<DragOverlay dropAnimation={{ duration: 200, easing: "ease-out" }}>
					{(source) => {
						if (!source || source.type !== "task") return null;

						const task = sections?.flatMap((group) => group.tasks ?? []).find((task) => task.task_id === source.id);
						if (!task) return null;

						return <TaskListItemDragPreview task={task} />;
					}}
				</DragOverlay>
			</DragDropProvider>
		</div>
	);
};

export const TaskList: React.FC<TaskListProps> = ({ associatedId, associationType, filters, columns, ...props }) => (
	<TaskListProvider associatedId={associatedId} associationType={associationType} filters={filters} columns={columns}>
		<TaskListView {...props} />
	</TaskListProvider>
);
