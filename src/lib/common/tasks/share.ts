// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import i18next from "i18next";
import { toast as sonnerToast } from "sonner";
import { toast } from "../toaster";
import { TaskAssociationType } from "../server/association-types";

// TODO: For the tauri version this will not work, we need something for that later
const appHost = window.location.origin;

/**
 * Builds a link that opens the task sheet.
 *
 * @param inheritedProjectId - Project the parent tasks of a subtask belong to, the link opens the subtask on top of that project.
 */
export function getSharableTaskLink(associatedId: string | undefined, associationType: TaskAssociationType | undefined, taskId: string, inheritedProjectId?: string | null) {
	if (!associatedId || !associationType) {
		if (inheritedProjectId) return `${appHost}/share/task/${taskId}?project=${inheritedProjectId}`;
		return `${appHost}/share/task/${taskId}`;
	}

	return `${appHost}/share/task/${associationType}/${associatedId}/${taskId}`;
}

export async function copySharableTaskLink(shareLink: string | undefined) {
	if (!shareLink) return;

	try {
		await navigator.clipboard.writeText(shareLink);
		toast({ message: i18next.t("tasks:link-copied"), icon: "link" });
	} catch (err) {
		console.error(err);
		sonnerToast.error(i18next.t("tasks:link-copy-failed"));
	}
}
