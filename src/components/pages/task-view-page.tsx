// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useMemo, useState } from "react";
import { QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { taskPageView, taskViewFilters } from "@/components/tasks/query";
import { TaskBoard } from "@/components/tasks/task-board";
import { TaskList } from "@/components/tasks/task-list";
import { ProjectPage, TaskPageMeta } from "@/lib/common/server/entity-types";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { TaskGrouping } from "@/lib/common/tasks/groups";

interface TaskViewPageProps {
	page: ProjectPage;
	associatedId: string;
	associationType: TaskAssociationType;
	pagesQueryKey: QueryKey;
	canSaveView: boolean;
	searchTerm: string | undefined;
	onSearch: (term: string) => void;
}

export const TaskViewPage: React.FC<TaskViewPageProps> = ({ page, associatedId, associationType, pagesQueryKey, canSaveView, searchTerm, onSearch }) => {
	const auth = useAuth();
	const { t } = useTranslation("tasks");
	const queryClient = useQueryClient();

	const savedView = taskPageView(page.page_meta);
	const [view, setView] = useState(savedView);
	const filters = useMemo(() => taskViewFilters(view, searchTerm), [view.grouping, view.ordering, view.filtering, searchTerm]);

	// Filters that have no value yet are not part of the view.
	const currentView: TaskPageMeta = { ...view, filtering: view.filtering.filter((entry) => entry.value.length > 0) };

	const saveView = useMutation({
		mutationFn: async () => {
			const r = await sendServerRequest(
				{
					method: "PUT",
					url: `/pages/${page.page_id}/update`,
					body: { page_meta: currentView }
				},
				auth
			);

			return r.match(
				() => null,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: pagesQueryKey });
			toast.success(t("view-saved"));
		},
		onError: () => toast.error(t("view-save-error"))
	});

	// A view that differs from the saved one can be saved. Both list their keys in the order of taskPageView, so they compare as JSON.
	const onSaveView = canSaveView && JSON.stringify(currentView) !== JSON.stringify(savedView) ? () => saveView.mutate() : undefined;

	// The collapsed groups belong to the grouping they were collapsed in.
	const onGroupingChange = (grouping: TaskGrouping) =>
		setView({ ...view, grouping, collapsed: grouping.by === view.grouping.by && grouping.fieldId === view.grouping.fieldId ? view.collapsed : [] });

	if (page.page_type === "task-board") {
		return (
			<TaskBoard
				associatedId={associatedId}
				associationType={associationType}
				filters={filters}
				onSearch={onSearch}
				onGroupingChange={onGroupingChange}
				onOrderingChange={(ordering) => setView({ ...view, ordering })}
				onFilteringChange={(filtering) => setView({ ...view, filtering })}
				onSaveView={onSaveView}
				savingView={saveView.isPending}
			/>
		);
	}

	return (
		<TaskList
			associatedId={associatedId}
			associationType={associationType}
			filters={filters}
			columns={view.columns}
			onColumnsChange={(columns) => setView({ ...view, columns })}
			onSearch={onSearch}
			onGroupingChange={onGroupingChange}
			onOrderingChange={(ordering) => setView({ ...view, ordering })}
			onFilteringChange={(filtering) => setView({ ...view, filtering })}
			collapsedGroups={view.collapsed}
			onCollapsedGroupsChange={(collapsed) => setView({ ...view, collapsed })}
			onSaveView={onSaveView}
			savingView={saveView.isPending}
		/>
	);
};
