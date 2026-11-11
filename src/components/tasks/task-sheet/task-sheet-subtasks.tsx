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
import { cn } from "@/lib/common/utils";
import { taskSectionsQueryKey } from "../query";
import { Button } from "@/components/ui/button";

interface TaskSheetSubtasksProps {
	taskId: string | undefined;
	open: boolean;
}

export const TaskSheetSubtasks: React.FC<TaskSheetSubtasksProps> = ({ taskId, open }) => {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { setClosed } = useTask();
	const { setTaskSheet } = useGlobalDialog();
	const { t } = useTranslation(["tasks"]);
	const [toggledExpanded, setToggledExpanded] = useState<boolean>();
	const newSubtaskRef = useRef<HTMLInputElement>(null);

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

	return (
		<div className="flex flex-col">
			<div className="flex items-center gap-2">
				<label htmlFor="new-subtask">{t("tasks:subtasks")}</label>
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
							<div
								key={subtask.task_id}
								onClick={() => setTaskSheet((ts) => ({ ...ts, taskId: subtask.task_id, associatedId: undefined, associationType: undefined }))}
								className={cn("hover:bg-background-elevated flex cursor-pointer border-b", subtask.task_closed && "bg-background-surface")}
							>
								<div className="bg-background-surface flex w-12 shrink-0 items-center justify-center border-r">
									<Checkbox
										checked={!!subtask.task_closed}
										onClick={(e) => e.stopPropagation()}
										onCheckedChange={(checked) => setSubtaskClosed(subtask.task_id, checked === true)}
									/>
								</div>

								<span className={cn("min-w-0 grow truncate py-1.5 pl-3 text-sm leading-6 font-medium", subtask.task_closed && "opacity-50")}>
									{subtask.task_name}
								</span>

								{!!subtask.subtask_count && (
									<span className={cn("text-2xs mx-3 flex shrink-0 items-center gap-1", subtask.task_closed && "opacity-50")}>
										<ListTree size={12} /> {subtask.subtask_count}
									</span>
								)}
							</div>
						))}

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
					</div>
				</div>
			</div>
		</div>
	);
};
