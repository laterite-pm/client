// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { AuthContext } from "@/lib/common/auth";
import { useAuth } from "@auth";
import { TaskPageMeta } from "@/lib/common/server/entity-types";
import {
	NO_GROUP_ID,
	TaskAssigneeGroup,
	TaskDueGroup,
	TaskFieldGroup,
	TaskGroup,
	TaskGroupOrder,
	TaskGrouping,
	TaskSection,
	TaskStatusGroup,
	taskGroupId
} from "@/lib/common/tasks/groups";
import { addDays, format, parseISO } from "date-fns";
import { keepPreviousData, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetch, fetchSingle } from "@fetch";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { toast } from "sonner";

export const taskOrderColumns = ["status", "name", "assignee", "due_start", "due_end"] as const;

/** A column of the task itself, or a custom field as "field.<field id>". */
export type TaskOrderColumn = (typeof taskOrderColumns)[number] | `field.${string}`;

/** One entry of the ordering of the tasks inside a group, most significant first. */
export interface TaskOrdering {
	column: TaskOrderColumn;
	direction: TaskGroupOrder;
}

export const taskFilterNames = ["status", "assignee", "closed", "due_start", "due_end"] as const;

/** A filter on the task itself, or on a custom field as "field.<field id>". */
export type TaskFilterName = (typeof taskFilterNames)[number] | `field.${string}`;

/**
 * One filter of a view. What is filtered on decides how the value reads:
 * - status, assignee and select or tags fields: ids and/or "none", joined by "|"
 * - closed and checkbox fields: "true" or "false"
 * - due_start, due_end and date fields: a "from..to" pair of plain dates, either side may be empty
 * - number fields: a "from..to" pair of numbers, either side may be empty
 * - text and url fields: the text to contain
 *
 * A filter with "" as its value is still being filled in and is not applied.
 */
export interface TaskFilterEntry {
	name: TaskFilterName;
	value: string;
}

/** What the tasks of a view are read with. */
export interface TaskFilters {
	search?: string;
	grouping?: TaskGrouping;
	ordering?: TaskOrdering[];
	filtering?: TaskFilterEntry[];
}

export const defaultGrouping: TaskGrouping = { by: "sections", order: "asc", showEmpty: true };

const isValidTaskGrouping = (grouping: TaskGrouping) => ["sections", "status", "assignee", "due", "field"].includes(grouping.by) && (grouping.by !== "field" || !!grouping.fieldId);

const isTaskOrderColumn = (column: string) => taskOrderColumns.some((known) => known === column) || (column.startsWith("field.") && column.length > "field.".length);

const isTaskFilterName = (name: string) => taskFilterNames.some((known) => known === name) || (name.startsWith("field.") && name.length > "field.".length);

/**
 * Reads the view a task page is saved with.
 *
 * A view saved by an earlier version can lack the keys added since, and can still group, sort, filter or show a
 * column on priorities, which tasks no longer have. The keys come in a fixed order, whichever way the server
 * returns them.
 */
export const taskPageView = (meta: TaskPageMeta | null): TaskPageMeta => ({
	grouping: meta?.grouping && isValidTaskGrouping(meta.grouping) ? meta.grouping : defaultGrouping,
	ordering: meta?.ordering?.filter((entry) => isTaskOrderColumn(entry.column)) ?? [],
	filtering: meta?.filtering?.filter((entry) => isTaskFilterName(entry.name)) ?? [],
	collapsed: meta?.collapsed ?? [],
	columns: meta?.columns?.filter((column) => (column.type as string) !== "priority") ?? []
});

/** Builds the filters the tasks of a view are read with. */
export const taskViewFilters = (view: TaskPageMeta, search: string | undefined): TaskFilters => ({
	search,
	grouping: view.grouping,
	ordering: view.ordering,
	filtering: view.filtering
});

/** Shared prefix of all task section query keys, so callers can invalidate every task list/board view at once. */
export const taskSectionsQueryKey = ["task-groups"];

export const getTaskQueryKey = (associatedId: string, associationType: TaskAssociationType, filters: TaskFilters | null) => [
	...taskSectionsQueryKey,
	associatedId,
	associationType,
	filters
];

// The number of tasks a group starts with, and the number each further load adds.
const TASK_LIMIT = 10;

/** The endpoint the tasks of a grouping are read from. */
const groupUrl = (grouping: TaskGrouping | undefined, associationType: TaskAssociationType, associatedId: string) => {
	if (grouping?.by === "field") return `/tasks/group/field/${grouping.fieldId}/associated/${associationType}/${associatedId}`;

	const group = !grouping || grouping.by === "sections" ? "section" : grouping.by;
	return `/tasks/group/${group}/associated/${associationType}/${associatedId}`;
};

const serializeTaskOrdering = (ordering: TaskOrdering[] | undefined): string | undefined =>
	ordering?.length ? ordering.map(({ column, direction }) => `${column}:${direction}`).join(",") : undefined;

const dateRangePattern = /^(\d{4}-\d{2}-\d{2})?\.\.(\d{4}-\d{2}-\d{2})?$/;

/**
 * Formats the filters for the backend, leaving out the ones that have no value yet.
 *
 * A date range is picked as inclusive whole days, where the backend takes RFC 3339 timestamps with an exclusive end.
 * The type of a custom field is not known here, so a value counts as a date range when it reads as one.
 */
const serializeTaskFiltering = (filtering: TaskFilterEntry[] | undefined): string | undefined => {
	const chosen = filtering?.filter((entry) => entry.value.length > 0);
	if (!chosen?.length) return undefined;

	return chosen
		.map(({ name, value }) => {
			if (!dateRangePattern.test(value)) return `${name}:${value}`;

			const [from, to] = value.split("..");
			const start = from ? `${from}T00:00:00Z` : "";
			const end = to ? `${format(addDays(parseISO(to), 1), "yyyy-MM-dd")}T00:00:00Z` : "";
			return `${name}:${start}..${end}`;
		})
		.join(",");
};

/** The groups of tasks a view shows, each with its first tasks. */
export const tasksQueryOptions = (associatedId: string, associationType: TaskAssociationType, filters: TaskFilters | null, auth: AuthContext) =>
	queryOptions({
		queryKey: getTaskQueryKey(associatedId, associationType, filters),
		placeholderData: keepPreviousData,
		queryFn: async ({ client, queryKey }): Promise<TaskGroup[]> => {
			const grouping = filters?.grouping;
			const url = groupUrl(grouping, associationType, associatedId);

			// A refetch asks for as many tasks as the longest group already shows, so
			// the tasks that were loaded on scroll are not dropped and loaded again.
			const loaded = client.getQueryData<TaskGroup[]>(queryKey)?.map((group) => group.tasks?.length ?? 0) ?? [];

			const params = {
				search: filters?.search,
				task_limit: Math.max(TASK_LIMIT, ...loaded),
				// Sections carry an order of their own and the due buckets come back in a
				// fixed one. The groups of the other groupings are ordered the way the view asks for.
				order: grouping?.by === "sections" || grouping?.by === "due" ? undefined : grouping?.order,
				task_order_by: serializeTaskOrdering(filters?.ordering),
				task_filter: serializeTaskFiltering(filters?.filtering)
			};

			switch (grouping?.by) {
				case "status": {
					const groups = await fetch<TaskStatusGroup>({ method: "GET", url, params }, auth);
					return groups?.map((group) => ({ ...group, group_type: "status" })) ?? [];
				}
				case "assignee": {
					const groups = await fetch<TaskAssigneeGroup>({ method: "GET", url, params }, auth);
					return groups?.map((group) => ({ ...group, group_type: "assignee" })) ?? [];
				}
				case "field": {
					const groups = await fetch<TaskFieldGroup | TaskDueGroup>({ method: "GET", url, params }, auth);
					// A date field comes back in the buckets of the due grouping, a select or tags field in its options.
					const fieldGroups: TaskGroup[] = groups?.map((group) => ("due" in group ? { ...group, group_type: "date" } : { ...group, group_type: "field" })) ?? [];

					// Like the due buckets, the ones of a date field come back in a fixed order.
					if (grouping.order !== "desc" || fieldGroups[0]?.group_type !== "date") return fieldGroups;

					const dated = fieldGroups.filter((group) => taskGroupId(group) !== NO_GROUP_ID);
					const undated = fieldGroups.filter((group) => taskGroupId(group) === NO_GROUP_ID);
					return [...dated.reverse(), ...undated];
				}
				case "due": {
					const groups = await fetch<TaskDueGroup>({ method: "GET", url, params }, auth);
					const buckets: TaskGroup[] = groups?.map((group) => ({ ...group, group_type: "due" })) ?? [];

					// The buckets always come back running from overdue to later, so the
					// descending view turns them around here. The bucket of tasks without a
					// due date is kept last whichever way the rest sorts.
					if (grouping.order !== "desc") return buckets;

					const dated = buckets.filter((group) => taskGroupId(group) !== NO_GROUP_ID);
					const undated = buckets.filter((group) => taskGroupId(group) === NO_GROUP_ID);
					return [...dated.reverse(), ...undated];
				}
				default: {
					const sections = await fetch<TaskSection>({ method: "GET", url, params }, auth);
					return sections?.map((section) => ({ ...section, group_type: "sections" })) ?? [];
				}
			}
		}
	});

/** Loads the next tasks of a group and adds them to the groups the view already holds. */
export const useLoadAdditionalTasks = (associatedId: string, associationType: TaskAssociationType, filters: TaskFilters | null) => {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const queryKey = getTaskQueryKey(associatedId, associationType, filters);

	return useMutation({
		mutationFn: async (groupId: string): Promise<TaskGroup | null> => {
			const url = `${groupUrl(filters?.grouping, associationType, associatedId)}/${groupId}`;
			const params = {
				search: filters?.search,
				limit: TASK_LIMIT,
				// The group carries on after the tasks it already shows.
				offset: queryClient.getQueryData<TaskGroup[]>(queryKey)?.find((group) => taskGroupId(group) === groupId)?.tasks?.length ?? 0,
				order_by: serializeTaskOrdering(filters?.ordering),
				filter: serializeTaskFiltering(filters?.filtering)
			};

			switch (filters?.grouping?.by) {
				case "status": {
					const group = await fetchSingle<TaskStatusGroup>({ method: "GET", url, params }, auth);
					return group ? { ...group, group_type: "status" } : null;
				}
				case "assignee": {
					const group = await fetchSingle<TaskAssigneeGroup>({ method: "GET", url, params }, auth);
					return group ? { ...group, group_type: "assignee" } : null;
				}
				case "field": {
					const group = await fetchSingle<TaskFieldGroup | TaskDueGroup>({ method: "GET", url, params }, auth);
					if (!group) return null;
					return "due" in group ? { ...group, group_type: "date" } : { ...group, group_type: "field" };
				}
				case "due": {
					const group = await fetchSingle<TaskDueGroup>({ method: "GET", url, params }, auth);
					return group ? { ...group, group_type: "due" } : null;
				}
				default: {
					const section = await fetchSingle<TaskSection>({ method: "GET", url, params }, auth);
					return section ? { ...section, group_type: "sections" } : null;
				}
			}
		},
		onSuccess: (page) => {
			if (!page) return;

			queryClient.setQueryData<TaskGroup[]>(queryKey, (groups) =>
				groups?.map((group) =>
					taskGroupId(group) === taskGroupId(page) ? { ...group, tasks: [...(group.tasks ?? []), ...(page.tasks ?? [])], has_more_tasks: page.has_more_tasks } : group
				)
			);
		},
		onError: (err) => {
			console.error(err);
			toast.error((err as Record<string, any>).message ?? err);
		}
	});
};
