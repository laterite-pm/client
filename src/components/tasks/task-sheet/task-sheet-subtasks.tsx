// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ListTree, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Task } from "@/lib/common/server/entity-types";
import { useTask } from "@/lib/common/tasks/usetask";
import { useGlobalDialog } from "@/context/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { cn, focusAndSelectElement } from "@/lib/common/utils";
import { taskSectionsQueryKey } from "../query";
import { Button } from "@/components/ui/button";
import { TaskContextMenu } from "../task-context-menu";
import { useTaskSheet } from "./context";

export const TaskSheetSubtasks: React.FC = () => {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { setClosed, update } = useTask();
	const { setTaskSheet } = useGlobalDialog();
	const { taskId, open, permissions } = useTaskSheet();
	const { t } = useTranslation(["tasks"]);
	const [toggledExpanded, setToggledExpanded] = useState<boolean>();
	const newSubtaskRef = useRef<HTMLInputElement>(null);
	const titleRefs = useRef<Record<string, HTMLSpanElement | null>>({});

	useEffect(() => {
		if (toggledExpanded) newSubtaskRef.current?.focus();
	}, [toggledExpanded]);

	const { data: subtasks } = useQuery({
		queryKey: ["task-subtasks", taskId],
		queryFn: () =>
			fetch<Task>(
				{
					method: "GET",
					url: `/tasks/${taskId}/subtasks`,
					params: {
						columns: ["task_id", "task_name", "task_closed"]
					}
				},
				auth
			),
		enabled: open && typeof taskId !== "undefined"
	});

	const expanded = toggledExpanded ?? !!subtasks?.length;

	const createSubtask = async (input: HTMLInputElement) => {
		const title = input.value.trim();
		if (!title || typeof taskId === "undefined") return;

		const r = await sendServerRequest(
			{
				url: "/tasks/create",
				method: "POST",
				body: { task_name: title, associated_id: taskId, association_type: "task" }
			},
			auth
		);

		r.match(
			() => {
				input.value = "";
				queryClient.invalidateQueries({ queryKey: ["task-subtasks", taskId] });
				queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });
			},
			(err) => {
				console.error(err);
				toast.error(err.message);
			}
		);
	};

	const setSubtaskClosed = async (subtaskId: string, closed: boolean) => {
		const r = await setClosed(closed, subtaskId);

		r.match(
			() => queryClient.invalidateQueries({ queryKey: ["task-subtasks", taskId] }),
			(err) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
			}
		);
	};

	const renameSubtask = async (subtask: Task, element: HTMLElement) => {
		const title = element.textContent?.trim();

		if (!title || title === subtask.task_name) {
			element.textContent = subtask.task_name ?? null;
			return;
		}

		const r = await update({ task_name: title }, subtask.task_id);

		r.match(
			() => queryClient.invalidateQueries({ queryKey: ["task-subtasks", taskId] }),
			(err) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
				element.textContent = subtask.task_name ?? null;
			}
		);
	};

	if (!permissions.create && !subtasks?.length) return null;

	return (
		<div className="flex flex-col">
			<div className="flex items-center gap-2">
				<label htmlFor={permissions.create ? "new-subtask" : undefined}>{t("tasks:subtasks")}</label>
				<Button
					icon={expanded ? "chevron-down" : subtasks?.length ? "chevron-right" : "plus"}
					size="icon-sm"
					variant="ghost"
					aria-expanded={expanded}
					// Keeps focus in the input, its blur would close the list before this click toggles it.
					onMouseDown={(e) => e.preventDefault()}
					onClick={() => setToggledExpanded(!expanded)}
				/>
			</div>

			<div inert={!expanded} className={cn("grid transition-all duration-100", expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
				<div className="min-h-0 overflow-hidden">
					<div className="mt-2 overflow-hidden rounded-lg border">
						{subtasks?.map((subtask) => (
							<TaskContextMenu
								key={subtask.task_id}
								taskId={subtask.task_id}
								inheritedProjectId={subtask.inherited_associated_id}
								onRename={permissions.update ? () => focusAndSelectElement(titleRefs.current[subtask.task_id]) : undefined}
								canUpdate={permissions.update}
								canDelete={permissions.delete}
							>
								<div
									onClick={() => setTaskSheet((ts) => ({ ...ts, taskId: subtask.task_id, associatedId: undefined, associationType: undefined }))}
									className={cn(
										"hover:bg-background-elevated flex cursor-pointer border-b",
										!permissions.create && "last:border-b-0",
										subtask.task_closed && "bg-background-surface"
									)}
								>
									<div className="bg-background-surface flex w-12 shrink-0 items-center justify-center border-r">
										<Checkbox
											checked={!!subtask.task_closed}
											disabled={!permissions.update}
											onClick={(e) => e.stopPropagation()}
											onCheckedChange={(checked) => {
												if (permissions.update) setSubtaskClosed(subtask.task_id, checked === true);
											}}
										/>
									</div>

									<div className={cn("min-w-0 grow py-1.5 pl-2 text-sm leading-6 font-medium wrap-break-word", subtask.task_closed && "opacity-50")}>
										<span
											key={subtask.task_name}
											ref={(element) => {
												titleRefs.current[subtask.task_id] = element;
											}}
											onClick={permissions.update ? (e) => e.stopPropagation() : undefined}
											onKeyDown={
												permissions.update
													? (e) => {
															if (e.key === "Enter") {
																e.preventDefault();
																e.currentTarget.blur();
															} else if (e.key === "Escape") {
																// Keeps the sheet open, it closes on an Escape that reaches the document.
																e.stopPropagation();
																e.preventDefault();
																e.currentTarget.textContent = subtask.task_name ?? null;
																e.currentTarget.blur();
															}
														}
													: undefined
											}
											onFocus={permissions.update ? (e) => (e.currentTarget.spellcheck = true) : undefined}
											onBlur={
												permissions.update
													? (e) => {
															e.currentTarget.spellcheck = false;
															renameSubtask(subtask, e.currentTarget);
														}
													: undefined
											}
											contentEditable={permissions.update}
											spellCheck={false}
											suppressContentEditableWarning
											className={cn(
												"w-max max-w-full rounded box-decoration-clone px-1 outline-none",
												permissions.update && "focus:bg-background focus:ring-primary/40 cursor-text focus:block focus:ring-2"
											)}
										>
											{subtask.task_name}
										</span>
									</div>

									{!!subtask.subtask_count && (
										<span className={cn("text-2xs mx-3 flex shrink-0 items-center gap-1", subtask.task_closed && "opacity-50")}>
											<ListTree size={12} /> {subtask.subtask_count}
										</span>
									)}
								</div>
							</TaskContextMenu>
						))}

						{permissions.create && (
							<label className="text-foreground-muted focus-within:text-foreground flex cursor-text">
								<div className="flex w-12 shrink-0 items-center justify-center">
									<Plus className="size-4" />
								</div>

								<input
									id="new-subtask"
									ref={newSubtaskRef}
									placeholder={t("tasks:new-subtask-placeholder")}
									className="placeholder:text-foreground-muted min-w-0 grow bg-transparent px-3 py-1.5 text-sm leading-6 outline-none"
									onKeyDown={(e) => {
										if (e.key === "Enter") {
											e.preventDefault();
											createSubtask(e.currentTarget);
										} else if (e.key === "Escape" && !subtasks?.length) {
											// Keeps the sheet open, it closes on an Escape that reaches the document.
											e.stopPropagation();
											e.preventDefault();
											e.currentTarget.value = "";
											setToggledExpanded(false);
										}
									}}
									onBlur={(e) => {
										if (!subtasks?.length && !e.currentTarget.value.trim()) setToggledExpanded(false);
									}}
								/>
							</label>
						)}
					</div>
				</div>
			</div>
		</div>
	);
};
