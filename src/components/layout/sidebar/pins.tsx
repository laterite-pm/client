// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useAuth } from "@auth";
import { useQueryClient } from "@tanstack/react-query";
import { useDragDropMonitor, useDroppable } from "@dnd-kit/react";
import { pointerIntersection } from "@dnd-kit/collision";
import { Pin as PinIcon, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { useSidebar } from "@/context/sidebar";
import { ProjectSelect } from "@/components/ui/project-select";
import { Empty, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { newPin } from "@/lib/common/pinned/new-pin";
import { deletePin } from "@/lib/common/pinned/delete-pin";
import { setPinOrder } from "@/lib/common/pinned/set-pin-order";
import { Pin, Project } from "@/lib/common/server/entity-types";
import SidebarPin from "./pin";

interface SidebarPinsProps {
	onLinkClick: () => void;
}

const SidebarPins = ({ onLinkClick }: SidebarPinsProps) => {
	const { t } = useTranslation("sidebar");
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { open, pins } = useSidebar();
	const [draggedPins, setDraggedPins] = useState<Array<Pin & Project> | null>(null);

	const createNewPin = async (project_id: string) => {
		const r = await newPin("project", project_id, auth);

		r.match(
			(_) => {
				queryClient.invalidateQueries({ queryKey: ["sidebar-pins", "project"] });
			},
			(err) => {
				console.error(err);
			}
		);
	};

	const removePin = async (pin_id: number) => {
		const r = await deletePin(pin_id, auth);

		r.match(
			(_) => {
				queryClient.invalidateQueries({ queryKey: ["sidebar-pins", "project"] });
			},
			(err) => {
				console.error(err);
			}
		);
	};

	const { ref, isDropTarget } = useDroppable({
		id: "sidebar-pins",
		accept: ["project"],
		collisionDetector: pointerIntersection
	});

	useDragDropMonitor({
		onDragStart: (event) => {
			if (event.operation.source?.type === "pin" && pins) {
				setDraggedPins(pins);
			}
		},
		onDragOver: (event) => {
			const { source, target } = event.operation;
			if (!source || source.type !== "pin" || !target || source.id === target.id) {
				return;
			}

			setDraggedPins((prev) => {
				if (!prev) return prev;
				const from = prev.findIndex((pin) => pin.pin_id === source.id);
				const to = prev.findIndex((pin) => pin.pin_id === target.id);
				if (from === -1 || to === -1) return prev;

				const next = [...prev];
				next.splice(to, 0, next.splice(from, 1)[0]);
				return next;
			});
		},
		onDragEnd: async (event) => {
			const { source, target } = event.operation;
			if (!source) {
				return;
			}

			if (source.type === "pin") {
				const newIndex = draggedPins?.findIndex((pin) => pin.pin_id === source.id) ?? -1;
				const oldIndex = pins?.findIndex((pin) => pin.pin_id === source.id) ?? -1;

				if (event.canceled || !draggedPins || newIndex === -1 || newIndex === oldIndex) {
					setDraggedPins(null);
					return;
				}

				const r = await setPinOrder(
					draggedPins[newIndex].pin_id,
					{
						previous_order_key: draggedPins[newIndex - 1]?.pin_order_key,
						next_order_key: draggedPins[newIndex + 1]?.pin_order_key
					},
					auth
				);

				if (r.isErr()) {
					console.error(r.error);
				} else {
					// Refetch before letting go of the dragged order, so the pins never flash back to the old order.
					await queryClient.invalidateQueries({ queryKey: ["sidebar-pins", "project"] });
				}

				setDraggedPins(null);
				return;
			}

			if (event.canceled || source.type !== "project" || target?.id !== "sidebar-pins") {
				return;
			}

			if (pins?.some((pin) => pin.pin_associated_id === source.id)) {
				return;
			}

			createNewPin(`${source.id}`);
		}
	});

	if (typeof pins === "undefined") {
		return null;
	}

	const shownPins = draggedPins ?? pins;

	return (
		<div ref={ref} className={cn("mt-2 flex flex-col items-start p-3 whitespace-nowrap transition-colors", isDropTarget && "bg-sidebar-highlight", !open && "hidden")}>
			<div className="flex w-full items-center justify-between">
				<span className="text-2xs text-foreground-muted p-1.5 uppercase">{t("pinned-projects")}</span>

				<ProjectSelect tooltipText="sidebar:pin-project" excludeIds={pins.map((pin) => pin.pin_associated_id)} onChange={createNewPin}>
					<div className="text-foreground-muted hover:bg-sidebar-highlight hover:text-sidebar-foreground flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors">
						<Plus size={14} />
					</div>
				</ProjectSelect>
			</div>

			{pins.length === 0 && (
				<Empty className="bg-background-elevated mt-1 gap-2 rounded-lg p-4 whitespace-normal">
					<EmptyMedia className="mb-0">
						<PinIcon className="size-4" />
					</EmptyMedia>

					<EmptyTitle className="text-foreground-muted text-xs">{t("pinned-projects-empty")}</EmptyTitle>
				</Empty>
			)}

			<div className="flex-flex-col w-full gap-2">
				{shownPins.map((pin, index) => (
					<SidebarPin key={pin.pin_id} pin={pin} index={index} onLinkClick={onLinkClick} onDelete={removePin} />
				))}
			</div>
		</div>
	);
};

export default SidebarPins;
