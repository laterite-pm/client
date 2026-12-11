// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSection } from "@/lib/common/tasks/groups";
import { toast } from "sonner";
import { useTaskList } from "./context";
import { useTask } from "@/lib/common/tasks/usetask";
import { cn, focusAndSelectElement } from "@/lib/common/utils";
import { useRef, useState } from "react";
import { useGlobalDialogActions } from "@/context/dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { taskSectionsQueryKey } from "../query";
import { TaskContextMenu } from "../task-context-menu";
import { TaskListCells } from "./cells";

interface TaskListSubtasksProps {
	parentId: string;
	depth: number;
}

export const TaskListSubtasks: React.FC<TaskListSubtasksProps> = ({ parentId, depth }) => {
	const { displayStyle, showCheckboxes } = useTaskList();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { t } = useTranslation("tasks");

	const { data: subtasks } = useQuery({
		queryKey: ["task-subtasks", parentId, "list"],
		queryFn: () =>
			fetch<TaskSection["tasks"][number]>(
				{
					method: "GET",
					url: `/tasks/${parentId}/subtasks`,
					params: {
						columns: ["task_id", "task_name", "task_description", "task_due_start", "task_due_end", "task_closed", "task_creator_id", "task_created"]
					}
				},
				auth
			)
	});

	const createSubtask = async (input: HTMLInputElement) => {
		const title = input.value.trim();
		if (!title) return;

		const r = await sendServerRequest(
			{
				url: "/tasks/create",
				method: "POST",
				body: { task_name: title, associated_id: parentId, association_type: "task" }
			},
			auth
		);

		r.match(
			() => {
				input.value = "";
				queryClient.invalidateQueries({ queryKey: ["task-subtasks", parentId] });
				queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });
			},
			(err) => {
				console.error(err);
				toast.error(err.message);
			}
		);
	};

	if (!subtasks) return null;

	return (
		<>
			{subtasks.map((subtask) => (
				<TaskListSubtask key={subtask.task_id} subtask={subtask} parentId={parentId} depth={depth} />
			))}

			<div className={cn("bg-background flex flex-row", displayStyle === "open" && "px-7 last:border-b")}>
				{displayStyle === "sheet" && <div className="bg-background-surface border-border sticky left-0 z-10 w-12 shrink-0 border-r" />}

				<label
					className={cn(
						"text-foreground-muted focus-within:text-foreground border-border bg-background sticky left-0 z-10 flex cursor-text items-center gap-2 overflow-hidden border-r pr-4",
						displayStyle === "sheet" ? "left-12 py-1.5 pl-3" : "py-2",
						displayStyle === "boxed" && "pl-4",
						displayStyle === "open" && (showCheckboxes ? "pl-4" : "pl-9")
					)}
					style={{ width: "var(--task-list-column-task)", minWidth: "var(--task-list-column-task)" }}
				>
					<Plus className="size-4 shrink-0" style={{ marginLeft: depth * 28 }} />

					<input
						placeholder={t("new-subtask-placeholder")}
						className="placeholder:text-foreground-muted min-w-0 grow bg-transparent text-sm leading-6 outline-none"
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								createSubtask(e.currentTarget);
							} else if (e.key === "Escape") {
								e.preventDefault();
								e.currentTarget.value = "";
								e.currentTarget.blur();
							}
						}}
					/>
				</label>
			</div>
		</>
	);
};

interface TaskListSubtaskProps extends TaskListSubtasksProps {
	subtask: TaskSection["tasks"][number];
}

const TaskListSubtask: React.FC<TaskListSubtaskProps> = ({ subtask, parentId, depth }) => {
	const { displayStyle } = useTaskList();
	const queryClient = useQueryClient();
	const { setTaskSheet } = useGlobalDialogActions();
	const { update, setAssignee, setStatus, setDue, setClosed, setField } = useTask(subtask.task_id);
	const [expanded, setExpanded] = useState(false);
	const titleRef = useRef<HTMLSpanElement>(null);

	const submit = async (request: Promise<{ match: (ok: () => void, err: (err: unknown) => void) => void }>) => {
		const result = await request;

		result.match(
			() => {
				queryClient.invalidateQueries({ queryKey: ["task-subtasks", parentId] });
			},
			(err) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
			}
		);
	};

	const submitTitle = async (element: HTMLElement) => {
		const title = element.textContent?.trim();

		if (!title || title === subtask.task_name) {
			element.textContent = subtask.task_name ?? null;
			return;
		}

		const result = await update({ task_name: title });

		result.match(
			() => {
				queryClient.invalidateQueries({ queryKey: ["task-subtasks", parentId] });
			},
			(err) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
				element.textContent = subtask.task_name ?? null;
			}
		);
	};

	return (
		<>
			<TaskContextMenu taskId={subtask.task_id} inheritedProjectId={subtask.inherited_associated_id} onRename={() => focusAndSelectElement(titleRef.current)}>
				<div
					onClick={() => setTaskSheet({ open: true, taskId: subtask.task_id })}
					className={cn(
						"hover:bg-background-elevated group relative flex cursor-pointer flex-row",
						displayStyle === "open" && "px-7 last:border-b",
						subtask.task_closed && "bg-background-surface"
					)}
				>
					<TaskListCells
						task={subtask}
						associationType="project"
						associatedId={subtask.inherited_associated_id ?? undefined}
						depth={depth}
						titleRef={titleRef}
						expanded={expanded}
						onExpandedChange={setExpanded}
						onTitleSubmit={submitTitle}
						onClosedChange={(closed) => submit(setClosed(closed))}
						onAssigneeChange={(userId) => submit(setAssignee(userId))}
						onDueChange={(range) => submit(setDue({ start: range.from, end: range.to }))}
						onStatusChange={(statusId) => submit(setStatus(statusId, parentId))}
						onFieldChange={(fieldId, value) => submit(setField(fieldId, value, parentId))}
					/>
				</div>
			</TaskContextMenu>

			{expanded && !!subtask.subtask_count && <TaskListSubtasks parentId={subtask.task_id} depth={depth + 1} />}
		</>
	);
};
