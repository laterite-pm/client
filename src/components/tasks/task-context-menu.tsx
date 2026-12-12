// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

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
import { useGlobalDialogActions } from "@/context/dialog";
import { Task } from "@/lib/common/server/entity-types";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { TaskSection } from "@/lib/common/tasks/groups";
import { useTask } from "@/lib/common/tasks/usetask";
import { copySharableTaskLink, getSharableTaskLink } from "@/lib/common/tasks/share";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpDown, BellDot, Calendar, Link, PaintBucket, Pencil, Plus, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { NotificationPreferencesDialog } from "../settings/notification-preferences";

interface TaskContextMenuProps {
	taskId: Task["task_id"];
	children: React.ReactNode;
	onRename?: () => void;
	associatedId?: string;
	associationType?: TaskAssociationType;
	/** Project the parent tasks of a subtask belong to, used for its share link. */
	inheritedProjectId?: string | null;
	sections?: TaskSection[];
	sectionId?: string;
	onMoveToSection?: (section: TaskSection) => void;
	canUpdate?: boolean;
	canDelete?: boolean;
}

export const TaskContextMenu: React.FC<TaskContextMenuProps> = ({
	children,
	taskId,
	onRename,
	associatedId,
	associationType,
	inheritedProjectId,
	sections,
	sectionId,
	onMoveToSection,
	canUpdate = true,
	canDelete = true
}) => {
	const { t } = useTranslation(["common", "tasks"]);
	const { setTaskScheduleDialog } = useGlobalDialogActions();
	const { trash } = useTask();
	const [notificationsOpen, setNotificationsOpen] = useState(false);

	const showMoveToSection = !!sections?.length && !!onMoveToSection;
	const showEditActions = !!onRename || canUpdate || showMoveToSection;

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
				<ContextMenuContent className="w-64">
					{onRename && (
						<ContextMenuItem onClick={() => setTimeout(onRename, 300)}>
							<Pencil />
							{t("tasks:rename")}
						</ContextMenuItem>
					)}

					{canUpdate && (
						<ContextMenuItem onClick={() => setTaskScheduleDialog({ open: true, taskId })}>
							<Calendar />
							{t("tasks:schedule.label")}
						</ContextMenuItem>
					)}

					{showMoveToSection && (
						<>
							{(onRename || canUpdate) && <ContextMenuSeparator />}

							<ContextMenuSub>
								<ContextMenuSubTrigger>
									<ArrowUpDown className="mr-2" />
									{t("tasks:move-to-section")}
								</ContextMenuSubTrigger>

								<ContextMenuSubContent className="w-56">
									{sections.map((section) => (
										<ContextMenuItem key={section.section_id} onClick={() => onMoveToSection(section)} disabled={sectionId === section.section_id}>
											<span className="bg-foreground-muted/40 h-4 w-1 shrink-0 rounded" style={{ backgroundColor: section.section_color }} />
											<span className="truncate">{section.section_name || t("tasks:section.untitled")}</span>
										</ContextMenuItem>
									))}
								</ContextMenuSubContent>
							</ContextMenuSub>
						</>
					)}

					{showEditActions && <ContextMenuSeparator />}

					<ContextMenuItem onClick={() => copySharableTaskLink(getSharableTaskLink(associatedId, associationType, taskId, inheritedProjectId))}>
						<Link />
						{t("tasks:copy-link")}
					</ContextMenuItem>

					<ContextMenuItem onClick={() => setNotificationsOpen(true)}>
						<BellDot />
						{t("tasks:notification-settings")}
					</ContextMenuItem>

					{canDelete && (
						<>
							<ContextMenuSeparator />

							<ContextMenuItem onClick={() => trash(taskId)} variant="destructive">
								<Trash />
								{t("tasks:delete")}
							</ContextMenuItem>
						</>
					)}
				</ContextMenuContent>
			</ContextMenu>

			<NotificationPreferencesDialog scope={["task"]} associatedId={taskId} resourceType="task" open={notificationsOpen} onOpenChange={setNotificationsOpen} />
		</>
	);
};

interface TaskSectionContextMenuProps {
	children: React.ReactNode;
	disabled?: boolean;
	orientation: "horizontal" | "vertical";
	onRename: () => void;
	onChangeColor: () => void;
	onNewSection: (placement: "before" | "after") => void;
}

export const TaskSectionContextMenu: React.FC<TaskSectionContextMenuProps> = ({ children, disabled, orientation, onRename, onChangeColor, onNewSection }) => {
	const { t } = useTranslation("tasks");

	return (
		<ContextMenu>
			<ContextMenuTrigger asChild>{children}</ContextMenuTrigger>

			{!disabled && (
				<ContextMenuContent className="w-64" finalFocus={false}>
					<ContextMenuItem onClick={() => setTimeout(onRename, 300)}>
						<Pencil />
						{t("section.rename")}
					</ContextMenuItem>

					<ContextMenuItem onClick={() => setTimeout(onChangeColor, 300)}>
						<PaintBucket />
						{t("section.change-color")}
					</ContextMenuItem>

					<ContextMenuSeparator />

					<ContextMenuSub>
						<ContextMenuSubTrigger>
							<Plus className="mr-2" />
							{t("new-section")}
						</ContextMenuSubTrigger>

						<ContextMenuSubContent className="w-48">
							<ContextMenuItem onClick={() => onNewSection("before")}>
								{orientation === "horizontal" ? <ArrowLeft /> : <ArrowUp />}
								{orientation === "horizontal" ? t("section.new-left") : t("section.new-top")}
							</ContextMenuItem>

							<ContextMenuItem onClick={() => onNewSection("after")}>
								{orientation === "horizontal" ? <ArrowRight /> : <ArrowDown />}
								{orientation === "horizontal" ? t("section.new-right") : t("section.new-bottom")}
							</ContextMenuItem>
						</ContextMenuSubContent>
					</ContextMenuSub>

					<ContextMenuSeparator />

					<ContextMenuItem variant="destructive">
						<Trash />
						{t("section.delete")}
					</ContextMenuItem>
				</ContextMenuContent>
			)}
		</ContextMenu>
	);
};
