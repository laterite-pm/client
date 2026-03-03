// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn, focusAndSelectElement, maxLength } from "@/lib/common/utils";
import { useSortable } from "@dnd-kit/react/sortable";
import { useGlobalDialogActions } from "@/context/dialog";
import { useEffect, useRef, useState } from "react";
import { TaskSection } from "@/lib/common/tasks/groups";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { Calendar, ListTree, Loader2, MessagesSquare, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { lexicalToPlainText } from "@/lib/common/editor/format";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback, UserAvatar } from "@/components/ui/avatar";
import { pointerIntersection } from "@dnd-kit/collision";
import { TaskContextMenu } from "../task-context-menu";
import { useTaskActions } from "../actions";
import { UserSelect } from "@/components/ui/user-select";
import { determineDueDateColor, formatDate } from "@/lib/common/dates";
import { useStatus } from "@/lib/common/status";

interface TaskBoardItemProps {
	task: TaskSection["tasks"][number];
	associatedId: string;
	associationType: TaskAssociationType;
	className?: string;
	index: number;
	sectionId: string;
	queryKey: string[];
	dragDisabled: boolean;
}

export const TaskBoardItem: React.FC<TaskBoardItemProps> = ({ task, className, index, sectionId, queryKey, associatedId, associationType, dragDisabled }) => {
	const titleRef = useRef<HTMLParagraphElement>(null);
	const { t } = useTranslation(["common", "tasks"]);
	const { sections, submitTitle, setTaskAssignee, moveToSection } = useTaskActions({ task, sectionId, queryKey, associatedId });
	const { setTaskSheet } = useGlobalDialogActions();
	const { getStatus } = useStatus("task", associationType === "project" ? "project" : undefined, associationType === "project" ? associatedId : undefined);
	const wasDragged = useRef(false);

	const { ref, isDragging } = useSortable({
		// A task that can't be dragged may be on screen in several groups, and a sortable id has to be unique.
		id: dragDisabled ? `${sectionId}-${task.task_id}` : task.task_id,
		group: sectionId,
		accept: "task",
		type: "task",
		index,
		disabled: dragDisabled,
		collisionDetector: pointerIntersection,
		transition: {
			duration: 100,
			easing: "ease-out"
		}
	});

	useEffect(() => {
		if (isDragging) wasDragged.current = true;
	}, [isDragging]);

	const status = typeof task.task_association_status !== "undefined" ? getStatus(task.task_association_status) : undefined;
	const muted = !!task.task_closed;

	return (
		<TaskContextMenu
			onRename={() => focusAndSelectElement(titleRef.current)}
			taskId={task.task_id}
			associatedId={associatedId}
			associationType={associationType}
			sections={sections}
			sectionId={sectionId}
			onMoveToSection={moveToSection}
		>
			<div
				onClick={() => {
					if (!wasDragged.current) setTaskSheet({ open: true, taskId: task.task_id, associatedId, associationType });
					wasDragged.current = false;
				}}
				ref={ref}
				style={{ borderColor: muted ? status?.status_color : undefined }}
				className={cn(
					"hover:border-primary/50 bg-background relative flex cursor-pointer flex-col items-start gap-2 rounded-xl border p-3",
					isDragging ? "border-primary overlay opacity-50" : null,
					muted && "bg-background/50 opacity-50",
					className
				)}
			>
				{task.task_id?.startsWith("new-") && (
					<span className="absolute right-4 flex items-center justify-center">
						<Loader2 className="h-5 w-5 animate-spin" />
					</span>
				)}

				{status && (
					<Badge size="sm" icon={status.status_icon} className="mt-0.5" color={status.status_color}>
						{status.status_name}
					</Badge>
				)}

				<div className="relative w-full">
					{/* Keyed on the name so a remount replaces the text React lost track of while it was edited by hand. */}
					<p
						key={task.task_name}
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
						ref={titleRef}
						suppressContentEditableWarning
						className="text-md focus:ring-primary/20 -mx-1 mb-1 cursor-text rounded px-1 text-left font-bold outline-none focus:ring-2"
						onBlur={(e) => submitTitle(e.currentTarget)}
						contentEditable
					>
						{task.task_name}
					</p>
				</div>
				<p className="text-left text-sm">{maxLength(lexicalToPlainText(task.task_description), 120)}</p>

				{typeof task.subtasks !== "undefined" && <Progress label={t("progress")} className="mt-4" value={(task.subtasks.finished / task.subtasks.count) * 100} />}

				{!!task.task_due_start && (
					<div className="flex w-full items-center justify-between">
						<div className={cn("flex items-center gap-1 text-xs", determineDueDateColor(task.task_due_start, task.task_due_end))}>
							<Calendar size={12} /> {formatDate(task.task_due_start, task.task_due_end, { year: false, weekday: true })}
						</div>
					</div>
				)}

				<div className="flex w-full justify-between border-t pt-2">
					<div className="flex items-center gap-2">
						<div className="flex items-center gap-1 text-xs">
							{!!task.comment_count && (
								<>
									<MessagesSquare size={12} /> {task.comment_count}
								</>
							)}
							{!!task.subtask_count && (
								<>
									<ListTree size={12} /> {task.subtask_count}
								</>
							)}
						</div>
					</div>

					<div onClick={(e) => e.stopPropagation()}>
						<UserSelect tooltipText="tasks:add-collaborator" onChange={setTaskAssignee}>
							{task.user_id ? (
								<UserAvatar className="size-6" user_id={task.user_id} first_name={task.first_name} last_name={task.last_name} />
							) : (
								<Avatar className="size-6 cursor-pointer border border-dashed text-xs">
									<AvatarFallback className="bg-background-surface/20">
										<UserPlus size={12} />
									</AvatarFallback>
								</Avatar>
							)}
						</UserSelect>
					</div>
				</div>
			</div>
		</TaskContextMenu>
	);
};

interface TaskBoardNewTaskProps {
	onSubmit: (title: string | undefined) => void;
}

export const TaskBoardNewTask: React.FC<TaskBoardNewTaskProps> = ({ onSubmit }) => {
	const titleRef = useRef<HTMLParagraphElement>(null);
	const [title, setTitle] = useState<string>();
	const { t } = useTranslation("tasks");

	useEffect(() => {
		focusAndSelectElement(titleRef.current);
	}, []);

	return (
		<div className="bg-background relative flex flex-col items-start rounded-xl border p-4">
			<div className="relative flex w-full items-start justify-between gap-2">
				{!title && <span className="text-foreground-muted pointer-events-none absolute top-1.5 left-2 select-none">{t("new-task-title-placeholder")}</span>}
				<p
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							e.preventDefault();
							e.currentTarget.blur();
						} else if (e.key === "Escape") {
							e.preventDefault();
							onSubmit(undefined);
						}
					}}
					ref={titleRef}
					suppressContentEditableWarning
					className="text-md ring-primary/20 border-primary mb-1 w-full rounded border p-1.5 text-left font-bold ring-2 outline-none focus:ring-3"
					onBlur={() => onSubmit(title)}
					contentEditable
					onInput={(e) => setTitle(e.currentTarget.textContent ?? undefined)}
				/>
			</div>
		</div>
	);
};

interface TaskBoardItemDragPreviewProps {
	task: TaskSection["tasks"][number];
	associatedId: string;
	associationType: TaskAssociationType;
	className?: string;
}

export const TaskBoardItemDragPreview: React.FC<TaskBoardItemDragPreviewProps> = ({ task, associatedId, associationType, className }) => {
	const { getStatus } = useStatus("task", associationType === "project" ? "project" : undefined, associationType === "project" ? associatedId : undefined);
	const { t } = useTranslation("common");

	const status = typeof task.task_association_status !== "undefined" ? getStatus(task.task_association_status) : undefined;
	const muted = !!task.task_closed;

	return (
		<div
			style={{ borderColor: muted ? status?.status_color : undefined }}
			className={cn("bg-background/60 relative flex flex-col items-start gap-2 rounded-xl border p-3 backdrop-blur", muted && "bg-background/50 opacity-80", className)}
		>
			{status && (
				<Badge size="sm" icon={status.status_icon} className="mt-0.5" color={status.status_color}>
					{status.status_name}
				</Badge>
			)}

			<div className="relative w-full">
				<p className="text-md mb-1 text-left font-bold">{task.task_name}</p>
			</div>

			<p className="text-left text-sm">{maxLength(lexicalToPlainText(task.task_description), 120)}</p>

			{typeof task.subtasks !== "undefined" && <Progress label={t("progress")} className="mt-4" value={(task.subtasks.finished / task.subtasks.count) * 100} />}

			<div className="flex w-full justify-between border-t pt-2">
				<div className="flex items-center gap-2">
					<div className="flex items-center gap-1 text-xs">
						{!!task.comment_count && (
							<>
								<MessagesSquare size={12} /> {task.comment_count}
							</>
						)}
						{!!task.subtask_count && (
							<>
								<ListTree size={12} /> {task.subtask_count}
							</>
						)}
					</div>

					{!!task.task_due_start && (
						<div className={cn("flex items-center gap-1 text-xs", determineDueDateColor(task.task_due_start, task.task_due_end))}>
							<Calendar size={12} /> {formatDate(task.task_due_start, task.task_due_end, { year: false, weekday: true })}
						</div>
					)}
				</div>

				{task.user_id ? (
					<UserAvatar className="size-6" user_id={task.user_id} first_name={task.first_name} last_name={task.last_name} />
				) : (
					<Avatar className="size-6 cursor-pointer border border-dashed text-xs">
						<AvatarFallback className="bg-background-surface/20">
							<UserPlus size={12} />
						</AvatarFallback>
					</Avatar>
				)}
			</div>
		</div>
	);
};
