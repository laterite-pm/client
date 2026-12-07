// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { getTaskQueryKey, TaskFilters } from "@/components/tasks/query";
import { fetch } from "@fetch";
import { meQueryOptions } from "@/lib/common/permission";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { CustomField } from "@/lib/common/server/entity-types";
import { ColumnWidths, taskListColumnId, TaskListColumn, TaskListDisplayStyle } from ".";

const defaultColumnWidths: ColumnWidths = {
	task: 600,
	assignee: 150,
	due: 200,
	status: 160,
	creator: 150,
	created: 180
};

const defaultFieldColumnWidth = 180;
const STORAGE_KEY = "task-list-column-widths";

interface TaskListContextValue {
	associatedId: string;
	associationType: TaskAssociationType;
	filters: TaskFilters;
	queryKey: string[];
	columns: TaskListColumn[];
	fields: CustomField[] | undefined;
	resizeColumn: (columnId: string, width: number) => void;
	displayStyle: TaskListDisplayStyle;
	compact: boolean;
	showCheckboxes: boolean;
}

const TaskListContext = createContext<TaskListContextValue | null>(null);

interface TaskListProviderProps {
	associatedId: string;
	associationType: TaskAssociationType;
	filters: TaskFilters;
	columns: TaskListColumn[];
	children: React.ReactNode;
}

export const TaskListProvider: React.FC<TaskListProviderProps> = ({ associatedId, associationType, filters, columns: viewColumns, children }) => {
	const auth = useAuth();
	const { data: me } = useQuery(meQueryOptions(auth));
	const displayStyle = me?.settings["task-list-display-style"] ?? "sheet";
	const compact = me?.settings["task-list-compact"] ?? true;
	const showCheckboxes = me?.settings["task-list-show-checkboxes"] ?? false;
	const queryKey = useMemo(() => getTaskQueryKey(associatedId, associationType, filters) as string[], [associatedId, associationType, filters]);

	// Custom fields belong to a project, so only the list of a project has them.
	const { data: fields } = useQuery({
		queryKey: ["project-custom-fields", associatedId],
		queryFn: async () => (await fetch<CustomField>({ method: "GET", url: `/projects/${associatedId}/fields` }, auth)) ?? [],
		enabled: associationType === "project"
	});

	// The column of a deleted field is left out. Until the fields are loaded every
	// column is kept, so a change made in the meantime does not drop them from the view.
	const columns = useMemo(
		() => (fields ? viewColumns.filter((column) => column.type !== "field" || fields.some((field) => field.field_id === column.field_id)) : viewColumns),
		[viewColumns, fields]
	);

	const [resizedColumnWidths, setResizedColumnWidths] = useState<ColumnWidths>(() => {
		const saved = localStorage.getItem(STORAGE_KEY);
		return saved ? JSON.parse(saved) : {};
	});

	const columnWidthVariables: Record<string, string> = {};
	for (const columnId of ["task", ...columns.map(taskListColumnId)]) {
		columnWidthVariables[`--task-list-column-${columnId}`] = `${resizedColumnWidths[columnId] ?? defaultColumnWidths[columnId] ?? defaultFieldColumnWidth}px`;
	}

	const resizeColumn = useCallback((columnId: string, width: number) => {
		setResizedColumnWidths((prev) => {
			const updated = { ...prev, [columnId]: width };

			if (Object.entries(updated).every(([column, width]) => width === defaultColumnWidths[column])) {
				localStorage.removeItem(STORAGE_KEY);
			} else {
				localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
			}

			return updated;
		});
	}, []);

	const taskList = useMemo(
		() => ({ associatedId, associationType, filters, queryKey, columns, fields, resizeColumn, displayStyle, compact, showCheckboxes }),
		[associatedId, associationType, filters, queryKey, columns, fields, resizeColumn, displayStyle, compact, showCheckboxes]
	);

	// The widths are CSS variables and deliberately not part of the context, so
	// resizing a column only restyles this element instead of re-rendering every row.
	return (
		<div className="contents" style={columnWidthVariables as React.CSSProperties}>
			<TaskListContext.Provider value={taskList}>{children}</TaskListContext.Provider>
		</div>
	);
};

export const useTaskList = () => {
	const taskList = useContext(TaskListContext);
	if (!taskList) throw new Error("useTaskList has to be used inside a TaskList");
	return taskList;
};
