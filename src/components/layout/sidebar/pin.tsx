// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Link } from "@tanstack/react-router";
import { useSortable } from "@dnd-kit/react/sortable";
import { RestrictToVerticalAxis } from "@dnd-kit/abstract/modifiers";
import { RestrictToElement } from "@dnd-kit/dom/modifiers";
import { PinOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import ProjectIcon from "@/components/projects/project-icon";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Pin, Project } from "@/lib/common/server/entity-types";

// Keeps a dragged pin on the vertical axis and inside the list it is rendered in.
const modifiers = [RestrictToVerticalAxis, RestrictToElement.configure({ element: (operation) => operation.source?.element?.parentElement ?? null })];

interface SidebarPinProps {
	pin: Pin & Project;
	index: number;
	onLinkClick: () => void;
	onDelete: (pin_id: number) => void;
}

const SidebarPin = ({ pin, index, onLinkClick, onDelete }: SidebarPinProps) => {
	const { t } = useTranslation("sidebar");
	const { ref } = useSortable({
		id: pin.pin_id,
		index,
		type: "pin",
		accept: "pin",
		modifiers,
		transition: { duration: 150, easing: "ease-out" }
	});

	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>
				<Link
					ref={ref}
					// dnd-kit gives a draggable without a role the role "button".
					role="link"
					to={`/app/projects/` + pin.pin_associated_id}
					className="flex items-center gap-2 rounded-md text-sidebar-foreground border p-1.5 text-sm transition-colors"
					activeOptions={{ exact: false }}
					activeProps={{ className: "border-border bg-sidebar-highlight" }}
					inactiveProps={{ className: "border-transparent hover:bg-active-background-muted" }}
					onClick={onLinkClick}
				>
					<ProjectIcon size="small" icon={pin.project_icon} color={pin.project_color} className="shrink-0" />
					<span className="truncate">{pin.project_name}</span>
				</Link>
			</ContextMenuTrigger>

			<ContextMenuContent className="w-56">
				<ContextMenuItem variant="destructive" onClick={() => onDelete(pin.pin_id)}>
					<PinOff />
					{t("unpin-project")}
				</ContextMenuItem>
			</ContextMenuContent>
		</ContextMenu>
	);
};

export default SidebarPin;
