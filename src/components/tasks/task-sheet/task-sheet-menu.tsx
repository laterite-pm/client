// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { useGlobalDialog } from "@/context/dialog";
import { useTask } from "@/lib/common/tasks/usetask";
import { BellDot, Calendar, Link, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useShortcut, useShortcuts } from "@/context/shortcuts";
import { copySharableTaskLink, getSharableTaskLink } from "@/lib/common/tasks/share";
import { NotificationPreferencesDialog } from "@/components/settings/notification-preferences";
import { useState } from "react";
import { useTaskSheet } from "./context";

interface TaskSheetMenuProps {
	children: React.ReactNode;
}

export const TaskSheetMenu: React.FC<TaskSheetMenuProps> = ({ children }) => {
	const { t } = useTranslation(["common", "tasks"]);
	const { trash } = useTask();
	const { closeTaskSheet, setTaskScheduleDialog, taskSheet } = useGlobalDialog();
	const { taskId, task, permissions } = useTaskSheet();
	const { displayShortcut } = useShortcuts();
	const [notificationsOpen, setNotificationsOpen] = useState(false);

	useShortcut("trash-open-task", () => {
		if (!permissions.delete || !taskId) return;
		trash(taskId);
	});
	useShortcut("schedule-open-task", () => {
		if (!permissions.update || !taskId) return;
		setTaskScheduleDialog({
			open: true,
			taskId
		});
	});

	if (!taskId) return null;

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
				<DropdownMenuContent className="w-64" align="end">
					<DropdownMenuGroup>
						<DropdownMenuItem
							onClick={() =>
								copySharableTaskLink(
									getSharableTaskLink(
										taskSheet["associatedId"],
										taskSheet["associationType"],
										taskId,
										task?.inherited_associated_id
									)
								)
							}
						>
							<Link />
							{t("tasks:copy-link")}
						</DropdownMenuItem>

						{permissions.update && (
							<DropdownMenuItem
								onClick={() =>
									setTaskScheduleDialog({
										open: true,
										taskId
									})
								}
							>
								<Calendar />
								{t("tasks:schedule.label")}
								<DropdownMenuShortcut>{displayShortcut("schedule-open-task")}</DropdownMenuShortcut>
							</DropdownMenuItem>
						)}

						<DropdownMenuItem onClick={() => setNotificationsOpen(true)}>
							<BellDot />
							{t("tasks:notification-settings")}
						</DropdownMenuItem>
					</DropdownMenuGroup>

					{permissions.delete && (
						<>
							<DropdownMenuSeparator />
							<DropdownMenuGroup>
								<DropdownMenuItem
									variant="destructive"
									onClick={() => {
										trash(taskId);
										closeTaskSheet();
									}}
								>
									<Trash />
									{t("tasks:delete")}
									<DropdownMenuShortcut>{displayShortcut("trash-open-task")}</DropdownMenuShortcut>
								</DropdownMenuItem>
							</DropdownMenuGroup>
						</>
					)}
				</DropdownMenuContent>
			</DropdownMenu>

			<NotificationPreferencesDialog scope={["task"]} associatedId={taskId} resourceType="task" open={notificationsOpen} onOpenChange={setNotificationsOpen} />
		</>
	);
};
