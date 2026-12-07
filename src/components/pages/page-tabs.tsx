// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { DragDropProvider, PointerSensor } from "@dnd-kit/react";
import { QueryKey, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { sendServerRequest } from "@fetch";
import { useAuth } from "@auth";
import { Tabs, TabsList } from "@/components/ui/tabs";
import { PageTab } from "@/components/pages/page-tab";
import { ProjectPage } from "@/lib/common/server/entity-types";

const sensors = [PointerSensor];

interface PageTabsProps {
	associationType: "project" | "user";
	associatedId: string;
	pagesQueryKey: QueryKey;
	pages: ProjectPage[];
	activePageId: string | null;
	canUpdate: boolean;
	canDelete: boolean;
}

export const PageTabs: React.FC<PageTabsProps> = ({ associationType, associatedId, pagesQueryKey, pages, activePageId, canUpdate, canDelete }) => {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [draggedPages, setDraggedPages] = useState<ProjectPage[] | null>(null);
	const shownPages = draggedPages ?? pages;

	return (
		<DragDropProvider
			sensors={sensors}
			onDragStart={() => setDraggedPages(pages)}
			onDragOver={(event) => {
				const { source, target } = event.operation;
				if (!source || !target || source.id === target.id) return;

				setDraggedPages((prev) => {
					if (!prev) return prev;
					const from = prev.findIndex((page) => page.page_id === source.id);
					const to = prev.findIndex((page) => page.page_id === target.id);
					if (from === -1 || to === -1) return prev;

					const next = [...prev];
					next.splice(to, 0, next.splice(from, 1)[0]);
					return next;
				});
			}}
			onDragEnd={async (event) => {
				const { source } = event.operation;
				const newIndex = draggedPages?.findIndex((page) => page.page_id === source?.id) ?? -1;
				const oldIndex = pages.findIndex((page) => page.page_id === source?.id);

				if (event.canceled || !draggedPages || newIndex === -1 || newIndex === oldIndex) {
					setDraggedPages(null);
					return;
				}

				const r = await sendServerRequest(
					{
						method: "PATCH",
						url: `/pages/${source?.id}/set-order`,
						body: {
							previous_order_key: draggedPages[newIndex - 1]?.page_order_key,
							next_order_key: draggedPages[newIndex + 1]?.page_order_key
						}
					},
					auth
				);

				if (r.isErr()) {
					toast.error(r.error.message);
				} else {
					// Refetch before letting go of the dragged order, so the tabs never flash back to the old order.
					await queryClient.invalidateQueries({ queryKey: pagesQueryKey });
				}

				setDraggedPages(null);
			}}
		>
			<Tabs value={activePageId}>
				<TabsList>
					{shownPages.map((page, index) => (
						<PageTab
							key={page.page_id}
							index={index}
							associationType={associationType}
							associatedId={associatedId}
							pagesQueryKey={pagesQueryKey}
							page={page}
							canUpdate={canUpdate}
							canDelete={canDelete}
						/>
					))}
				</TabsList>
			</Tabs>
		</DragDropProvider>
	);
};
