// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskSheet } from "@/components/tasks/task-sheet/task-sheet";
import { NewProjectDialog } from "@/components/projects/new-project-dialog";
import ScheduleTaskModal from "@/components/tasks/schedule";
import { FileDialog } from "@/components/files/file-dialog";
import { AccountSwitcher } from "@/components/session/select-session";

export const GlobalDialogs = () => {
	return (
		<>
			<TaskSheet />
			<FileDialog />
			<NewProjectDialog />
			<ScheduleTaskModal />
			<AccountSwitcher />
		</>
	);
};
