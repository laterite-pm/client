// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Button } from "@/components/ui/button";
import SearchBar from "@/components/ui/searchbar";
import { useRef } from "react";
import { useShortcut } from "@/context/shortcuts";
import { Plus, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TaskGroupByPopover } from "./group-by";
import { TaskSortPopover } from "./sort";
import { TaskFilterPopover } from "./filter";
import { TaskGrouping } from "@/lib/common/tasks/groups";
import { TaskFilterEntry, TaskOrdering } from "@/components/tasks/query";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { defaultGrouping } from "../query";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";

interface TaskFilterBarProps {
	associatedId: string;
	associationType: TaskAssociationType;
	defaultSearchValue?: string;
	onSearch: (term: string) => void;
	loading: boolean;
	onNewTask?: () => void;
	grouping?: TaskGrouping;
	ordering?: TaskOrdering[];
	filtering?: TaskFilterEntry[];
	onGroupingChange?: (grouping: TaskGrouping) => void;
	onOrderingChange?: (ordering: TaskOrdering[]) => void;
	onFilteringChange?: (filtering: TaskFilterEntry[]) => void;
	onSaveView?: () => void;
	savingView?: boolean;
}

export const TaskFilterBar = ({
	associatedId,
	associationType,
	defaultSearchValue,
	onSearch,
	loading,
	onNewTask,
	grouping,
	ordering,
	filtering,
	onGroupingChange,
	onOrderingChange,
	onFilteringChange,
	onSaveView,
	savingView
}: TaskFilterBarProps) => {
	const { t } = useTranslation("tasks");
	const searchBarRef = useRef<HTMLInputElement>(null);
	const auth = useAuth();
	const { data: permissions } = useQuery(mePermissionsQueryOptions(associatedId, auth));

	useShortcut("local-search", () => {
		searchBarRef.current?.focus();
	});

	return (
		<div className="bg-background flex items-center justify-between border-b px-5 py-2 md:px-10">
			<div className="flex items-center gap-2">
				{/* TODO temporary: the button opens a new task in the first group, which only a section can take for now */}
				{(grouping ?? defaultGrouping).by === "sections" && permissionMatch(permissions?.data, "tasks:create") && (
					<Button size="sm" onClick={onNewTask}>
						<Plus size={12} />
						New task
					</Button>
				)}
			</div>

			<div className="flex items-center gap-4">
				<div className="flex items-center gap-1">
					{onSaveView && (
						<Button size="sm" variant="outline" onClick={onSaveView} disabled={savingView}>
							<Save size={12} />
							{t("save-view")}
						</Button>
					)}

					<TaskFilterPopover value={filtering ?? []} onChange={(next) => onFilteringChange?.(next)} associationType={associationType} associatedId={associatedId} />
					<TaskSortPopover value={ordering ?? []} onChange={(next) => onOrderingChange?.(next)} associationType={associationType} associatedId={associatedId} />
					<TaskGroupByPopover value={grouping ?? defaultGrouping} onChange={(next) => onGroupingChange?.(next)} associationType={associationType} associatedId={associatedId} />
				</div>

				<SearchBar ref={searchBarRef} defaultValue={defaultSearchValue} onSearch={onSearch} loading={loading} />
			</div>
		</div>
	);
};
