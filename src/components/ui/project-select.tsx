// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { isValidElement, useState } from "react";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { cn } from "@/lib/common/utils";
import { useTranslation } from "react-i18next";
import { AuthContext, useAuth } from "@auth";
import { Project } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { fetchSingle } from "@fetch";
import ProjectIcon from "@/components/projects/project-icon";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { useQuery } from "@tanstack/react-query";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

interface ProjectSelectProps {
	children?: React.ReactNode;
	onChange?: (project_id: string) => void;

	/** Projects that the server leaves out of the results */
	excludeIds?: string[];
	tooltipActive?: boolean;

	/** The tooltip text should be provided as a translation key */
	tooltipText?: string;
}

const fetchProjects = async (search: string, excludeIds: string[] | undefined, authContext: AuthContext) => {
	return await fetchSingle<RowWithMeta<Project>>(
		{
			method: "GET",
			url: "/projects/query",
			params: {
				search,
				exclude_ids: excludeIds,
				columns: ["project_id", "project_name", "project_icon", "project_color"],
				order_by: "project_name",
				order: "asc"
			}
		},
		authContext
	);
};

export function ProjectSelect({ children, onChange, excludeIds, tooltipActive = true, tooltipText = "projects:select-tooltip" }: ProjectSelectProps) {
	const auth = useAuth();
	const { t } = useTranslation(["common", "projects"]);
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebouncedValue(search, { wait: 300 });
	const [open, setOpen] = useState(false);
	const [selected, setSelected] = useState<Project | null>(null);

	const { data: projects, isFetching } = useQuery({
		queryKey: ["projects", "select", debouncedSearch, excludeIds],
		queryFn: async () => {
			const result = await fetchProjects(debouncedSearch, excludeIds, auth);
			return result?.data ?? [];
		},
		enabled: open
	});

	const hasCustomTrigger = isValidElement(children);

	return (
		<Combobox
			items={projects ?? []}
			value={selected}
			open={open}
			inputValue={search}
			filter={null}
			itemToStringLabel={(project: Project) => project.project_name}
			isItemEqualToValue={(project, value) => project.project_id === value.project_id}
			onOpenChange={(value) => {
				setOpen(value);

				if (!value) {
					setSearch("");
				}
			}}
			onValueChange={(value) => {
				if (!value) {
					return;
				}

				onChange?.(value.project_id);
				setSelected(value);
				setOpen(false);
				setSearch("");
			}}
			onInputValueChange={(value, { reason }) => {
				setSearch(value);

				if (reason === "focus-out") {
					setOpen(false);
				} else if (reason === "input-change") {
					setOpen(true);
				}
			}}
		>
			<Tooltip delayDuration={200}>
				<TooltipTrigger asChild>
					{hasCustomTrigger ? (
						<ComboboxTrigger nativeButton={false} showIndicator={false} unstyled render={children} />
					) : (
						<ComboboxTrigger className="min-w-44">
							<span className={cn("truncate", !selected && "text-muted-foreground")}>{selected ? selected.project_name : t("projects:select-tooltip")}</span>
						</ComboboxTrigger>
					)}
				</TooltipTrigger>

				{tooltipActive && (
					<TooltipContent side="top" className="max-w-50 text-center">
						<p>{t(tooltipText)}</p>
					</TooltipContent>
				)}
			</Tooltip>

			<ComboboxContent className={cn("p-0", hasCustomTrigger && "w-56")} align="start">
				<ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />
				<ComboboxEmpty>{isFetching ? t("common:loading") : t("projects:not-found")}</ComboboxEmpty>
				<ComboboxList>
					{(projects ?? []).map((project) => (
						<ComboboxItem key={project.project_id} value={project}>
							<div className="flex min-w-0 items-center gap-2">
								<ProjectIcon size="small" icon={project.project_icon} color={project.project_color} />
								<span className="truncate text-sm">{project.project_name}</span>
							</div>
						</ComboboxItem>
					))}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}
