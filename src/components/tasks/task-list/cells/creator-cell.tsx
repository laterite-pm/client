// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQuery } from "@tanstack/react-query";
import { useUsers } from "@/context/users";
import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { UserAvatar } from "@/components/ui/avatar";

interface TaskListCreatorCellProps {
	task: TaskSection["tasks"][number];
	width: string;
	className: string;
}

export const TaskListCreatorCell: React.FC<TaskListCreatorCellProps> = ({ task, width, className }) => {
	const { getUser } = useUsers();

	// Queried per user, so the rows of one creator share a single request.
	const { data: creator } = useQuery({
		queryKey: ["task-creator", task.task_creator_id],
		queryFn: () => getUser(task.task_creator_id!),
		enabled: !!task.task_creator_id,
		staleTime: Infinity
	});

	return (
		<div className={className} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
			{creator && (
				<div className={cn("flex min-w-0 items-center gap-2", task.task_closed && "opacity-50")}>
					<UserAvatar className="size-7 shrink-0" user_id={creator.user_id} first_name={creator.first_name} last_name={creator.last_name} />

					<span className="block min-w-0 truncate text-sm">
						{creator.first_name} {creator.last_name}
					</span>
				</div>
			)}
		</div>
	);
};
