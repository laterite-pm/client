// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { QueryKey } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { useTranslation } from "react-i18next";
import { fetchSingle } from "@fetch";
import { useAuth } from "@auth";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { permissionMatch } from "@/lib/common/permission";
import { PageType, UserPermission } from "@/lib/common/server/entity-types";

export const pageTypes: Record<PageType, { icon: IconName; label: string }> = {
	"project-overview": { icon: "text-search", label: "overview" },
	"task-board": { icon: "square-dashed", label: "board" },
	"task-list": { icon: "list-todo", label: "list" },
	planner: { icon: "calendar", label: "planner" },
	files: { icon: "files", label: "files" },
	notepad: { icon: "notebook-pen", label: "notepad" }
};

/** The page types the user may add. A planner page takes `planner:read`. */
export const addablePageTypes = (permissions: UserPermission[] | undefined) =>
	(Object.keys(pageTypes) as PageType[]).filter((type) => type !== "planner" || permissionMatch(permissions, "planner:read"));

interface CreatePageButtonProps {
	associationType: "project" | "user";
	associatedId: string;
	pagesQueryKey: QueryKey;
	types?: PageType[];
	label?: string;
}

export const CreatePageButton: React.FC<CreatePageButtonProps> = ({ associationType, associatedId, pagesQueryKey, types = Object.keys(pageTypes) as PageType[], label }) => {
	const auth = useAuth();
	const { t } = useTranslation("projects");
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const [pageType, setPageType] = useState<PageType | null>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const finished = useRef(false);

	useEffect(() => {
		inputRef.current?.focus();
		inputRef.current?.select();
	}, [pageType]);

	const createPage = useMutation({
		mutationFn: ({ title, type }: { title: string; type: PageType }) =>
			fetchSingle<{ page_id: string }, [], Record<string, unknown>>(
				{
					method: "POST",
					url: "/pages/create",
					body: { association_type: associationType, associated_id: associatedId, page_title: title, page_type: type }
				},
				auth,
				{ showToastOnError: true, throwOnError: true }
			),
		onSuccess: async (data) => {
			await queryClient.invalidateQueries({ queryKey: pagesQueryKey });
			if (!data) return;

			if (associationType === "project") {
				navigate({ to: "/app/projects/$project_id/$page_id", params: { project_id: associatedId, page_id: data.page_id } });
			} else {
				navigate({ to: "/app/tasks/$page_id", params: { page_id: data.page_id } });
			}
		}
	});

	const finish = (title: string | null) => {
		if (finished.current || !pageType) return;
		finished.current = true;

		if (title && title.trim()) {
			createPage.mutate({ title: title.trim(), type: pageType });
		}

		setPageType(null);
	};

	return (
		<div className="flex items-center gap-2">
			{pageType && (
				<Input
					key={pageType}
					ref={inputRef}
					className="h-7 w-44"
					defaultValue={t("tabs." + pageTypes[pageType].label)}
					onKeyDown={(e) => {
						if (e.key === "Enter") finish(e.currentTarget.value);
						if (e.key === "Escape") finish(null);
					}}
					onBlur={(e) => finish(e.currentTarget.value)}
				/>
			)}
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					{label ? (
						<Button icon={Plus}>{label}</Button>
					) : (
						<Button variant="ghost" size="sm" aria-label={t("tabs.add")}>
							<Plus />
						</Button>
					)}
				</DropdownMenuTrigger>

				<DropdownMenuContent align="start" className="w-44" finalFocus={false}>
					{types.map((type) => (
						<DropdownMenuItem
							key={type}
							onClick={() => {
								finished.current = false;
								setPageType(type);
							}}
						>
							<DynamicIcon name={pageTypes[type].icon} />
							{t("tabs." + pageTypes[type].label)}
						</DropdownMenuItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
};
