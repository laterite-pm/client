// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useSortable } from "@dnd-kit/react/sortable";
import { QueryKey, useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Shapes, Trash } from "lucide-react";
import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { sendServerRequest } from "@fetch";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { useAuth } from "@auth";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from "@/components/ui/alert-dialog";
import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	ContextMenuTrigger
} from "@/components/ui/context-menu";
import { IconGrid } from "@/components/ui/icon-select";
import { Input } from "@/components/ui/input";
import { TabsTrigger } from "@/components/ui/tabs";
import { ProjectPage } from "@/lib/common/server/entity-types";
import { pageTypes } from "@/components/pages/create-page-button";
import { cn } from "@/lib/common/utils";

interface PageTabProps {
	associationType: "project" | "user";
	associatedId: string;
	pagesQueryKey: QueryKey;
	page: ProjectPage;
	index: number;
	canUpdate: boolean;
	canDelete: boolean;
}

export const PageTab: React.FC<PageTabProps> = ({ associationType, associatedId, pagesQueryKey, page, index, canUpdate, canDelete }) => {
	const auth = useAuth();
	const { t } = useTranslation("projects");
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const { page_id: activePageId } = useParams({ strict: false });
	const [renaming, setRenaming] = useState(false);
	const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);
	const renameFinished = useRef(false);
	const wasDragged = useRef(false);

	const { ref: sortableRef, isDragging } = useSortable({
		id: page.page_id,
		index,
		type: "page",
		accept: "page",
		disabled: !canUpdate,
		transition: { duration: 150, easing: "ease-out" }
	});

	useEffect(() => {
		if (isDragging) wasDragged.current = true;
	}, [isDragging]);

	useEffect(() => {
		if (!renaming) return;
		inputRef.current?.focus();
		inputRef.current?.select();
	}, [renaming]);

	const updatePage = useMutation({
		mutationFn: async (body: { page_title?: string; page_icon?: IconName }) => {
			const r = await sendServerRequest<null, [], typeof body>({ method: "PUT", url: `/pages/${page.page_id}/update`, body }, auth);

			return r.match(
				() => null,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: pagesQueryKey }),
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? t("tabs.update-error-toast"));
		}
	});

	const deletePage = useMutation({
		mutationFn: async () => {
			const r = await sendServerRequest({ method: "DELETE", url: `/pages/${page.page_id}` }, auth);

			return r.match(
				() => null,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: async () => {
			toast.success(t("tabs.delete.deleted-toast"));
			setConfirmDeleteOpen(false);
			if (activePageId === page.page_id) {
				if (associationType === "project") {
					await navigate({ to: "/app/projects/$project_id", params: { project_id: associatedId } });
				} else {
					await navigate({ to: "/app/tasks" });
				}
			}
			queryClient.invalidateQueries({ queryKey: pagesQueryKey });
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? t("tabs.delete.error-toast"));
		}
	});

	const finishRename = (title: string | null) => {
		if (renameFinished.current) return;
		renameFinished.current = true;

		if (title && title.trim() && title.trim() !== page.page_title) {
			updatePage.mutate({ page_title: title.trim() });
		}

		setRenaming(false);
	};

	if (renaming) {
		return (
			<Input
				ref={inputRef}
				className="h-7 w-44"
				defaultValue={page.page_title}
				onKeyDown={(e) => {
					if (e.key === "Enter") finishRename(e.currentTarget.value);
					if (e.key === "Escape") finishRename(null);
				}}
				onBlur={(e) => finishRename(e.currentTarget.value)}
			/>
		);
	}

	const tabTrigger = (
		<TabsTrigger ref={sortableRef} value={page.page_id} className="flex items-center gap-2">
			<DynamicIcon name={page.page_icon ?? pageTypes[page.page_type].icon} className="size-4" />
			{page.page_title}
		</TabsTrigger>
	);

	// A drop ends with a click on the tab, which must not navigate.
	const onTabClick = (e: React.MouseEvent) => {
		if (wasDragged.current) e.preventDefault();
		wasDragged.current = false;
	};

	const tab =
		associationType === "project" ? (
			<Link to="/app/projects/$project_id/$page_id" params={{ project_id: associatedId, page_id: page.page_id }} className={cn(isDragging && "opacity-50")} onClick={onTabClick}>
				{tabTrigger}
			</Link>
		) : (
			<Link to="/app/tasks/$page_id" params={{ page_id: page.page_id }} className={cn(isDragging && "opacity-50")} onClick={onTabClick}>
				{tabTrigger}
			</Link>
		);

	if (!canUpdate && !canDelete) return tab;

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger asChild>{tab}</ContextMenuTrigger>

				<ContextMenuContent className="w-48" finalFocus={false}>
					{canUpdate && (
						<>
							<ContextMenuItem
								onClick={() => {
									renameFinished.current = false;
									setRenaming(true);
								}}
							>
								<Pencil />
								{t("tabs.rename")}
							</ContextMenuItem>

							<ContextMenuSub>
								<ContextMenuSubTrigger>
									<Shapes />
									{t("tabs.change-icon")}
								</ContextMenuSubTrigger>
								<ContextMenuSubContent className="w-80 p-0">
									<IconGrid value={page.page_icon} renderElement={ContextMenuItem} onSelect={(name) => updatePage.mutate({ page_icon: name })} />
								</ContextMenuSubContent>
							</ContextMenuSub>
						</>
					)}

					{canUpdate && canDelete && <ContextMenuSeparator />}

					{canDelete && (
						<ContextMenuItem variant="destructive" onClick={() => setConfirmDeleteOpen(true)}>
							<Trash />
							{t("tabs.delete.label")}
						</ContextMenuItem>
					)}
				</ContextMenuContent>
			</ContextMenu>

			<AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("tabs.delete.title")}</AlertDialogTitle>
						<AlertDialogDescription>{t("tabs.delete.description", { title: page.page_title })}</AlertDialogDescription>
					</AlertDialogHeader>

					<AlertDialogFooter>
						<AlertDialogCancel>{t("cancel", { ns: "common" })}</AlertDialogCancel>
						<AlertDialogAction variant="destructive" onClick={() => deletePage.mutate()} disabled={deletePage.isPending} loading={deletePage.isPending}>
							{t("tabs.delete.confirm")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
};
