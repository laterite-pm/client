// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { Calendar, Loader, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { StatusSelect } from "@/components/ui/status-select";
import { DatePicker } from "@/components/ui/datepicker";
import { toast } from "sonner";
import { DateRange } from "react-day-picker";
import { useTask } from "@/lib/common/tasks/usetask";
import { UserAvatar } from "@/components/ui/avatar";
import { UserSelect } from "@/components/ui/user-select";
import { Button } from "@/components/ui/button";
import { useGlobalDialog } from "@/context/dialog";
import { taskSectionsQueryKey } from "../query";
import { cn } from "@/lib/common/utils";
import { formatDate } from "@/lib/common/dates";
import { useTaskSheet } from "./context";

export const TaskSheetDetails: React.FC = () => {
	const queryClient = useQueryClient();
	const { setAssignee, setStatus, setDue } = useTask();
	const { taskSheet } = useGlobalDialog();
	const { taskId, task, assignee, permissions, refetchAssignee, refetchCollaborators, refetchActivity } = useTaskSheet();
	const { t, i18n } = useTranslation(["task", "common"]);

	const associatedId = task?.task_association_associated_id;
	const optionsAssociatedId = task?.task_association_type === "task" ? task.inherited_associated_id : associatedId;

	const defaultDue = useMemo<DateRange | undefined>(() => {
		return {
			from: task?.task_due_start ? new Date(task.task_due_start) : undefined,
			to: task?.task_due_end ? new Date(task.task_due_end) : undefined
		} as DateRange;
	}, [task]);

	const setTaskAssignee = useCallback(
		async (userId: string) => {
			const r = await setAssignee(userId, taskId);

			r.match(
				(_) => {
					refetchAssignee();
					refetchCollaborators();
					refetchActivity();
				},
				(err) => {
					console.error(err);
					toast.error((err as Record<string, any>).message ?? err);
				}
			);
		},
		[taskId, setAssignee, refetchAssignee, refetchCollaborators, refetchActivity]
	);

	const setTaskStatus = useCallback(
		async (statusId: string) => {
			if (typeof taskId === "undefined") {
				console.error("Task ID is undefined");
				toast.error("Error while updating task");
				return;
			}

			if (typeof associatedId === "undefined") {
				console.error("Associated ID is undefined");
				toast.error("Error while updating task");
				return;
			}

			const r = await setStatus(statusId, associatedId, taskId);

			r.match(
				(_) => {
					refetchActivity();
					queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });
					queryClient.invalidateQueries({ queryKey: ["task-subtasks"] });
				},
				(err) => {
					console.error(err);
					toast.error((err as Record<string, any>).message ?? err);
				}
			);
		},
		[taskId, associatedId, setStatus, refetchActivity, queryClient]
	);

	const onDueChange = useCallback(
		async (range: DateRange) => {
			if (typeof taskId === "undefined") {
				console.error("Task ID is undefined");
				toast.error("Error while updating task");
				return;
			}

			const newDue = await setDue({ start: range.from, end: range.to }, taskId);
			refetchActivity();

			return newDue;
		},
		[taskId, setDue, refetchActivity]
	);

	return (
		<div className={cn("grid grid-cols-3 gap-2", taskSheet.expanded && "grid-cols-2")}>
			<p className="text-muted-foreground flex items-center gap-2">
				<Users className="size-4" />
				{t("common:assignee")}
			</p>

			<div className={cn("col-span-2 flex items-center", taskSheet.expanded && "col-span-1")}>
				{permissions.update ? (
					<UserSelect tooltipActive={assignee === null} onChange={(user_id) => setTaskAssignee(user_id)}>
						{assignee ? (
							<UserAvatar hover_icon="edit-2" user_id={assignee.user_id} first_name={assignee.first_name} last_name={assignee.last_name} />
						) : (
							<Button size="xs" variant="outline" icon="user-check" className="text-foreground-muted border-dashed shadow-none">
								{t("tasks:set-assignee")}
							</Button>
						)}
					</UserSelect>
				) : assignee ? (
					<UserAvatar user_id={assignee.user_id} first_name={assignee.first_name} last_name={assignee.last_name} />
				) : (
					<span className="text-foreground-muted text-sm">—</span>
				)}
			</div>

			<p className="text-muted-foreground flex items-center gap-2">
				<Calendar className="size-4" />
				{t("common:due-date")}
			</p>

			{permissions.update ? (
				<DatePicker
					mode="range"
					onSelect={onDueChange}
					defaultValue={defaultDue}
					className={cn("col-span-2", taskSheet.expanded && "col-span-1")}
					showClearButton
					buttonClassName="h-6 w-max text-xs px-2 py-0.5"
					iconClassName="size-4"
				/>
			) : (
				<span className={cn("col-span-2 flex items-center text-sm", !task?.task_due_start && "text-foreground-muted", taskSheet.expanded && "col-span-1")}>
					{task?.task_due_start ? formatDate(task.task_due_start, task.task_due_end ?? undefined, { language: i18n.language }) : "—"}
				</span>
			)}

			{associatedId && optionsAssociatedId && permissions.readFields && (
				<>
					<p className="text-muted-foreground flex items-center gap-2">
						<Loader className="size-4" />
						{t("common:status")}
					</p>

					<StatusSelect
						defaultSelected={task?.task_association_status}
						triggerClassName={cn("col-span-2", taskSheet.expanded && "col-span-1")}
						onChange={(s) => setTaskStatus(s.status_id)}
						type="task"
						associationType="project"
						associatedId={optionsAssociatedId}
						disabled={!permissions.setStatus}
					/>
				</>
			)}
		</div>
	);
};
