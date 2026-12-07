// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { IconName } from "lucide-react/dynamic";
import { Task, User } from "@/lib/common/server/entity-types";

export type TaskSection = {
	section_id: string;
	section_name: string;
	section_color?: string;
	section_order_key?: string;
	has_more_tasks?: boolean;
	tasks: Array<
		Partial<Task> &
			Partial<User> & {
				task_id: string;
				subtasks?: {
					count: number;
					finished: number;
				};
			}
	>;
};

/**
 * A group of tasks as returned by the status grouping endpoints. The group
 * without a `status_id` holds the tasks that have no status set.
 */
export type TaskStatusGroup = {
	status_id?: string | null;
	status_name?: string | null;
	status_color?: string | null;
	status_icon?: IconName | null;
	status_is_final?: boolean | null;
	has_more_tasks?: boolean;
	tasks?: TaskSection["tasks"] | null;
};

/**
 * A group of tasks as returned by the assignee grouping endpoints. The group
 * without a `user_id` holds the tasks nobody is assigned to.
 */
export type TaskAssigneeGroup = {
	user_id?: string | null;
	first_name?: string | null;
	last_name?: string | null;
	has_more_tasks?: boolean;
	tasks?: TaskSection["tasks"] | null;
};

/**
 * A group of tasks as returned by the field grouping endpoints for a select or
 * tags field, one for every option. A date field is grouped in the buckets of
 * `TaskDueGroup` instead. The group without an `option_id` holds
 * the tasks that have no option picked. A task with several tags is in the
 * group of each of them.
 */
export type TaskFieldGroup = {
	option_id?: string | null;
	option_name?: string | null;
	option_color?: string | null;
	option_icon?: IconName | null;
	option_order_key?: string | null;
	has_more_tasks?: boolean;
	tasks?: TaskSection["tasks"] | null;
};

/**
 * The window a task's due date falls in, relative to the day the request is
 * made. `none` holds the tasks without a due date.
 */
export type TaskDueBucket = "overdue" | "today" | "tomorrow" | "this_week" | "this_month" | "later" | "none";

/**
 * A group of tasks as returned by the due grouping endpoints. The buckets are
 * the same fixed set for every view, empty ones included, and carry the window
 * they cover: `due_from` is inclusive and `due_to` exclusive, both left off
 * where the bucket runs open ended.
 */
export type TaskDueGroup = {
	due: TaskDueBucket;
	due_from?: string | null;
	due_to?: string | null;
	has_more_tasks?: boolean;
	tasks?: TaskSection["tasks"] | null;
};

/**
 * A group of tasks as a view renders it, tagged with the grouping it came from.
 * Every grouping names and colours its groups after something of its own, so a
 * view reads the fields of the grouping it is showing.
 */
export type TaskGroup =
	| ({ group_type: "sections" } & TaskSection)
	| ({ group_type: "status" } & TaskStatusGroup)
	| ({ group_type: "assignee" } & TaskAssigneeGroup)
	| ({ group_type: "due" } & TaskDueGroup)
	| ({ group_type: "field" } & TaskFieldGroup)
	| ({ group_type: "date" } & TaskDueGroup);

export type TaskGroupBy = "sections" | "status" | "assignee" | "due" | "field";
export type TaskGroupOrder = "asc" | "desc";

export interface TaskGrouping {
	by: TaskGroupBy;
	/** The select, tags or date field the tasks are grouped by, set when `by` is "field". */
	fieldId?: string;
	order: TaskGroupOrder;
	/** Empty groups are shown unless this is explicitly false. */
	showEmpty?: boolean;
}

export const NO_GROUP_ID = "none";
export interface TaskGroupDetails {
	id: string;
	name?: string | null;
	color?: string | null;

	/**
	 * Whether this is the group holding the tasks that have no status,
	 * assignee or field option set. It is named after that rather than after a value of its
	 * own, and nothing can be moved into it — there is nothing to set.
	 */
	unset: boolean;
}

export const taskGroupDetails = (group: TaskGroup): TaskGroupDetails => {
	switch (group.group_type) {
		case "status":
			return { id: group.status_id ?? NO_GROUP_ID, name: group.status_name, color: group.status_color, unset: !group.status_id };
		case "assignee":
			return { id: group.user_id ?? NO_GROUP_ID, name: [group.first_name, group.last_name].filter(Boolean).join(" "), unset: !group.user_id };
		case "due":
		case "date":
			return { id: group.due, name: null, unset: group.due === NO_GROUP_ID };
		case "field":
			return { id: group.option_id ?? NO_GROUP_ID, name: group.option_name, color: group.option_color, unset: !group.option_id };
		default:
			return { id: group.section_id, name: group.section_name, color: group.section_color, unset: false };
	}
};

export const taskGroupId = (group: TaskGroup): string => taskGroupDetails(group).id;
export const dueBucketKey = (due: TaskDueBucket) => `group.due.${due}`;
