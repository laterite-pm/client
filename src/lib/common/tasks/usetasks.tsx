// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useNewTask } from "./usetasks/new";

export const useTasks = (associatedId: string) => {
	const newTask = useNewTask(associatedId);

	return {
		newTask
	};
};
