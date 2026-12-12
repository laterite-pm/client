// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { UserAvatarRaw } from "@/components/ui/avatar";
import { UserAvatarGroup } from "@/components/ui/avatar-group";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@auth";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTaskSheet } from "./context";

/** Shows the collaborators of a task as avatars that open a list to remove people from the task or leave it. */
export const TaskSheetCollaborators: React.FC = () => {
	const { t } = useTranslation(["tasks", "common"]);
	const { activeSession } = useAuth();
	const { collaborators, assignee, permissions, removeTaskCollaborator } = useTaskSheet();

	if (!collaborators || collaborators.length === 0) return null;

	const sortedCollaborators = [...collaborators].sort((a, b) => {
		if (a.user_id === activeSession?.user_id) return -1;
		if (b.user_id === activeSession?.user_id) return 1;
		return 0;
	});

	return (
		<Popover>
			<PopoverTrigger
				openOnHover
				delay={150}
				closeDelay={150}
				aria-label={t("tasks:manage-collaborators")}
				// The avatar borders follow the highlight so the avatars stay cut out of each other.
				className="hover:bg-background-elevated data-popup-open:bg-background-elevated hover:**:data-[slot=avatar-group-item]:border-background-elevated data-popup-open:**:data-[slot=avatar-group-item]:border-background-elevated focus-visible:ring-primary/20 flex cursor-pointer items-center rounded-full outline-none focus-visible:ring-2"
			>
				<UserAvatarGroup size="sm" users={collaborators} hoverCards={false} />
			</PopoverTrigger>

			<PopoverContent align="start" side="top" className="w-80 gap-1 p-1.5">
				<PopoverHeader className="flex-row items-center justify-between px-2 pt-1.5 pb-1">
					<PopoverTitle>{t("common:collaborators")}</PopoverTitle>
					<span className="text-foreground-muted text-xs tabular-nums">{sortedCollaborators.length}</span>
				</PopoverHeader>

				<div className="flex max-h-72 flex-col overflow-y-auto">
					{sortedCollaborators.map((user) => (
						<div key={user.user_id} className="hover:bg-popover-highlight flex items-center gap-2.5 rounded-md px-2 py-1.5">
							<UserAvatarRaw user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />

							<div className="flex min-w-0 flex-1 flex-col">
								<span className="truncate font-medium">
									{user.first_name} {user.last_name}
									{user.user_id === activeSession?.user_id && <span className="text-foreground-muted font-normal"> ({t("tasks:collaborator-you")})</span>}
								</span>

								{user.email && <span className="text-foreground-muted truncate text-xs">{user.email}</span>}
							</div>

							{user.user_id === assignee?.user_id ? (
								<Badge size="sm" variant="gray" title={t("tasks:remove-collaborator-assignee")}>
									{t("common:assignee")}
								</Badge>
							) : user.inherited ? (
								<Badge size="sm" variant="gray" title={t("tasks:collaborator-inherited-hint")}>
									{t("tasks:collaborator-inherited")}
								</Badge>
							) : permissions.update && user.user_id === activeSession?.user_id ? (
								<Button size="xs" variant="ghost-muted" onClick={() => removeTaskCollaborator(user.user_id)}>
									{t("tasks:leave-task")}
								</Button>
							) : permissions.update ? (
								<Button
									size="icon-xs"
									variant="ghost-muted"
									icon={X}
									aria-label={t("tasks:remove-collaborator")}
									title={t("tasks:remove-collaborator")}
									onClick={() => removeTaskCollaborator(user.user_id)}
								/>
							) : null}
						</div>
					))}
				</div>
			</PopoverContent>
		</Popover>
	);
};
