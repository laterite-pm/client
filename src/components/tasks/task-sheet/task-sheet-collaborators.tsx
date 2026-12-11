// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { UserAvatarRaw } from "@/components/ui/avatar";
import { UserAvatarGroup } from "@/components/ui/avatar-group";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { User } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";

interface TaskSheetCollaboratorsProps {
	collaborators: Pick<User, "user_id" | "first_name" | "last_name">[];
	/** The assignee can not be removed, the server keeps them as a collaborator. */
	assigneeId: string | undefined;
	onRemove: (userId: string) => void;
}

/** Shows the collaborators of a task as avatars that open a list to remove people from the task or leave it. */
export const TaskSheetCollaborators: React.FC<TaskSheetCollaboratorsProps> = ({ collaborators, assigneeId, onRemove }) => {
	const { t } = useTranslation(["tasks", "common"]);
	const { activeSession } = useAuth();

	const sortedCollaborators = [...collaborators].sort((a, b) => {
		if (a.user_id === activeSession?.user_id) return -1;
		if (b.user_id === activeSession?.user_id) return 1;
		return 0;
	});

	if (sortedCollaborators.length === 0) return null;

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

			<PopoverContent align="start" side="top">
				<PopoverHeader>
					<PopoverTitle>{t("common:collaborators")}</PopoverTitle>
				</PopoverHeader>

				<div className="-mx-1 flex max-h-64 flex-col gap-0.5 overflow-y-auto">
					{sortedCollaborators.map((user) => (
						<div key={user.user_id} className="flex min-h-9 items-center gap-2 px-1">
							<UserAvatarRaw className="size-7" user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />

							<span className="min-w-0 flex-1 truncate">
								{user.first_name} {user.last_name}
								{user.user_id === activeSession?.user_id && <span className="text-foreground-muted"> ({t("tasks:collaborator-you")})</span>}
							</span>

							{user.user_id === assigneeId ? (
								<Badge size="sm" variant="gray" title={t("tasks:remove-collaborator-assignee")}>
									{t("common:assignee")}
								</Badge>
							) : user.user_id === activeSession?.user_id ? (
								<Button size="xs" variant="ghost-muted" onClick={() => onRemove(user.user_id)}>
									{t("tasks:leave-task")}
								</Button>
							) : (
								<Button
									size="icon-xs"
									variant="ghost-muted"
									icon={X}
									aria-label={t("tasks:remove-collaborator")}
									title={t("tasks:remove-collaborator")}
									onClick={() => onRemove(user.user_id)}
								/>
							)}
						</div>
					))}
				</div>
			</PopoverContent>
		</Popover>
	);
};
