// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { DragDropProvider, DragOverlay } from "@dnd-kit/react";
import { useState, Fragment } from "react";
import { TaskFilterEntry, TaskFilters, TaskOrdering } from "@/components/tasks/query";
import { TaskBoardSection } from "./section";
import { TaskBoardItem, TaskBoardItemDragPreview } from "./task";
import useTaskDndHandlers, { sensors } from "../dnd-handlers";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import TaskBoardSectionPlaceholder, { TaskBoardSectionSkeleton } from "./section-placeholder";
import { useShortcut } from "@/context/shortcuts";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { taskGroupId, TaskGroup, TaskGrouping } from "@/lib/common/tasks/groups";
import { TaskFilterBar } from "../filters";

interface TaskBoardProps {
	associatedId: string;
	associationType: TaskAssociationType;
	filters: TaskFilters;
	onSearch: (term: string) => void;
	onGroupingChange: (grouping: TaskGrouping) => void;
	onOrderingChange: (ordering: TaskOrdering[]) => void;
	onFilteringChange: (filtering: TaskFilterEntry[]) => void;
	onSaveView?: () => void;
	savingView?: boolean;
}

export const TaskBoard: React.FC<TaskBoardProps> = ({
	associatedId,
	associationType,
	filters,
	onSearch,
	onGroupingChange,
	onOrderingChange,
	onFilteringChange,
	onSaveView,
	savingView
}) => {
	const { t } = useTranslation("tasks");
	const [sectionPlaceholderPosition, setSectionPlaceholderPosition] = useState<number | null>(null);
	const [sectionSkeletonPosition, setSectionSkeletonPosition] = useState<number | null>(null);
	const [newTaskRequest, setNewTaskRequest] = useState(0);

	const groupedBySections = filters.grouping?.by === "sections";
	const sectionOrderKey = (group?: TaskGroup) => (group?.group_type === "sections" ? group.section_order_key : undefined);

	const { sections, dragDisabled, onDragStart, onDragOver, onDragEnd, queryKey, isFetching } = useTaskDndHandlers({ associatedId, associationType, filters });

	useShortcut("new-task-section", () => {
		if (groupedBySections) setSectionPlaceholderPosition(sections?.length ?? 0);
	});

	return (
		<div className="flex h-full flex-col">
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

			<div className="flex h-full w-full overflow-auto px-5 py-4 md:px-10">
				<div className="flex h-full w-max gap-6 pr-10">
					<DragDropProvider sensors={sensors} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd}>
						{sections?.map((group, i) => (
							<Fragment key={taskGroupId(group)}>
								{i === sectionPlaceholderPosition && (
									<TaskBoardSectionPlaceholder
										onBlur={() => setSectionPlaceholderPosition(null)}
										associatedId={associatedId}
										previousOrderKey={sectionOrderKey(sections[i - 1])}
										nextOrderKey={sectionOrderKey(group)}
										queryKey={queryKey as string[]}
										position={i}
										setSectionSkeletonPosition={setSectionSkeletonPosition}
									/>
								)}

								{i === sectionSkeletonPosition && <TaskBoardSectionSkeleton />}

								<TaskBoardSection
									setSectionPlaceholderPosition={setSectionPlaceholderPosition}
									group={group}
									index={i}
									associatedId={associatedId}
									associationType={associationType}
									filters={filters}
									newTaskRequest={i === 0 ? newTaskRequest : undefined}
								>
									{(group.tasks ?? []).map((task, ti) => (
										<TaskBoardItem
											key={task.task_id}
											index={ti}
											task={task}
											queryKey={queryKey as string[]}
											sectionId={taskGroupId(group)}
											associatedId={associatedId}
											associationType={associationType}
											dragDisabled={dragDisabled}
										/>
									))}
								</TaskBoardSection>
							</Fragment>
						))}

						{sections?.length === sectionSkeletonPosition && <TaskBoardSectionSkeleton />}

						{sections?.length === sectionPlaceholderPosition && (
							<TaskBoardSectionPlaceholder
								onBlur={() => setSectionPlaceholderPosition(null)}
								associatedId={associatedId}
								previousOrderKey={sectionOrderKey(sections[sections.length - 1])}
								queryKey={queryKey as string[]}
								position={sections.length}
								setSectionSkeletonPosition={setSectionSkeletonPosition}
							/>
						)}

						{groupedBySections && sectionPlaceholderPosition === null && (
							<div
								onClick={() => setSectionPlaceholderPosition(sections?.length ?? 0)}
								className="hover:bg-input hover:border-primary flex h-max w-80 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-2 py-8 text-sm font-medium transition"
							>
								<Plus size={16} />
								{t("new-section")}
							</div>
						)}

						<DragOverlay dropAnimation={{ duration: 200, easing: "ease-out" }}>
							{(source) => {
								if (!source || source.type !== "task") return null;

								const task = sections?.flatMap((group) => group.tasks ?? []).find((task) => task.task_id === source.id);
								if (!task) return null;

								return <TaskBoardItemDragPreview task={task} className="shadow-shadow shadow-xl" associatedId={associatedId} associationType={associationType} />;
							}}
						</DragOverlay>
					</DragDropProvider>
				</div>
			</div>
		</div>
	);
};
