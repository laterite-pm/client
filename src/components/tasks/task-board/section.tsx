// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn, focusAndSelectElement, simulateRightClick } from "@/lib/common/utils";
import { CollisionPriority } from "@dnd-kit/abstract";
import { useSortable } from "@dnd-kit/react/sortable";
import { useDroppable } from "@dnd-kit/react";
import { useTranslation } from "react-i18next";
import { TaskSectionContextMenu } from "../task-context-menu";
import { CalendarClock, EllipsisVertical, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { TaskFilters } from "@/components/tasks/query";
import { toast } from "sonner";
import { useTaskSection } from "@/lib/common/tasks/usetasksection";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { TaskBoardNewTask } from "./task";
import { useTasks } from "@/lib/common/tasks/usetasks";
import { useShortcut } from "@/context/shortcuts";
import { Button } from "@/components/ui/button";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { taskSectionsQueryKey, useLoadAdditionalTasks } from "../query";
import { dueBucketKey, taskGroupDetails, TaskGroup } from "@/lib/common/tasks/groups";
import { UserAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { ColorPicker } from "@/components/ui/color-picker";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";
import { Loader } from "@/components/ui/loader";

interface TaskBoardSectionProps {
	children: React.ReactNode;
	group: TaskGroup;
	index: number;
	className?: string;
	associatedId: string;
	associationType: TaskAssociationType;
	filters: TaskFilters | null;
	setSectionPlaceholderPosition: React.Dispatch<React.SetStateAction<number | null>>;
	newTaskRequest?: number;
}

export const TaskBoardSection: React.FC<TaskBoardSectionProps> = ({
	children,
	group,
	className,
	index,
	associatedId,
	associationType,
	filters,
	setSectionPlaceholderPosition,
	newTaskRequest
}) => {
	const groupedBySections = group.group_type === "sections";
	const { id: groupId, name: groupName, color: groupColor, unset: groupUnset } = taskGroupDetails(group);
	const groupTasks = group.tasks ?? [];
	const auth = useAuth();
	const { data: permissions } = useQuery(mePermissionsQueryOptions(associatedId, auth));

	// TODO temporary: creating a task is only wired up for sections, the other
	// groupings have nowhere to put a new task yet, so their add buttons are kept
	// out of the way until that lands.
	const canAddTasks = groupedBySections && permissionMatch(permissions?.data, "tasks:create");

	const titleRef = useRef<HTMLParagraphElement>(null);
	const queryClient = useQueryClient();
	const [newTaskPosition, setNewTaskPosition] = useState<"start" | "end" | null>(null);
	const [colorPickerOpen, setColorPickerOpen] = useState(false);
	const [pickedColor, setPickedColor] = useState<string>();
	const { t } = useTranslation(["tasks", "common"]);
	const { update } = useTaskSection();
	const { newTask } = useTasks(associatedId);
	const loadAdditional = useLoadAdditionalTasks(associatedId, associationType, filters);

	const [loaderInView, setLoaderInView] = useState(false);
	const loaderRef = useIntersectionObserver({
		onIntersect: () => setLoaderInView(true),
		onLeave: () => setLoaderInView(false)
	});

	// The loader can stay on screen while the group behind it changes: a loaded
	// page that does not push it out of view, or new filters that keep the
	// section mounted. Load the next page whenever that happens, not only when
	// the loader scrolls into view.
	useEffect(() => {
		if (loaderInView && group.has_more_tasks && !loadAdditional.isPending) loadAdditional.mutate(groupId);
	}, [loaderInView, group, loadAdditional.isPending]);

	const { handleRef, isDragging, ref } = useSortable({
		id: groupId,
		accept: ["taskSection", "task"],
		collisionPriority: CollisionPriority.Low,
		type: "taskSection",
		index,
		disabled: { draggable: !groupedBySections },
		transition: {
			duration: 200,
			easing: "cubic-bezier(0.25, 1, 0.5, 1)"
		}
	});

	const { ref: droppableRef } = useDroppable({
		id: `${groupId}-tasks`,
		accept: ["task"],
		data: {
			group: groupId,
			type: "taskContainer"
		}
	});

	useShortcut("new-task", () => {
		if (index === 0 && canAddTasks) setNewTaskPosition("end");
	});

	useEffect(() => {
		if (newTaskRequest && canAddTasks) {
			setNewTaskPosition("end");
		}
	}, [newTaskRequest, canAddTasks]);

	const submitNewTask = async (title: string | undefined) => {
		const position = newTaskPosition;
		setNewTaskPosition(null);

		if (!title) return;

		await newTask.mutateAsync({
			title,
			sectionId: groupId,
			associationType: associationType === "assignee" ? "user" : "project",
			position: position ?? undefined
		});

		// Keep the input open so the user can add another task right away.
		setNewTaskPosition(position);
	};

	const unnamed = groupUnset ? t(`group.no-${group.group_type}`) : t("section.untitled");

	const groupTitle = groupName === "recently-assigned" ? t("common:recently-assigned") : groupName || unnamed;

	const submitColor = async () => {
		if (!pickedColor || pickedColor === groupColor || !/^#[0-9a-f]{6}$/i.test(pickedColor)) {
			setPickedColor(undefined);
			return;
		}

		const result = await update(groupId, { data: { section_color: pickedColor } });

		await result.match(
			() => queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey }),
			(err: unknown) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
			}
		);

		setPickedColor(undefined);
	};

	const submitTitle = async (element: HTMLElement) => {
		const title = element.textContent?.trim();

		if (!title || title === groupTitle) {
			element.textContent = groupTitle;
			return;
		}

		const result = await update(groupId, { data: { section_name: title } });

		result.match(
			() => {
				queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });
			},
			(err: unknown) => {
				console.error(err);
				toast.error((err as Record<string, any>).message ?? err);
				element.textContent = groupTitle;
			}
		);
	};

	return (
		<div ref={ref}>
			<div
				ref={groupTasks.length === 0 ? droppableRef : undefined}
				className={cn(
					"shadow-shadow bg-background-surface transition-padding flex h-max max-h-full w-80 min-w-80 flex-col gap-2 overflow-auto rounded-xl border p-3 shadow-xl transition-colors",
					isDragging && "border-primary",
					className
				)}
			>
				<TaskSectionContextMenu
					disabled={!groupedBySections}
					orientation="horizontal"
					onRename={() => focusAndSelectElement(titleRef.current)}
					onChangeColor={() => {
						setPickedColor(groupColor ?? undefined);
						setColorPickerOpen(true);
					}}
					onNewSection={(placement) => setSectionPlaceholderPosition(placement === "before" ? index : index + 1)}
				>
					<div className="flex items-center justify-between gap-1">
						<div
							ref={groupedBySections ? handleRef : undefined}
							className={cn(
								"grow",
								groupedBySections && "cursor-grab",
								(groupedBySections || groupUnset) && "border-foreground-muted/40 border-l-5",
								groupUnset && "border-background-overlay"
							)}
							style={{ borderColor: groupUnset ? undefined : (pickedColor ?? groupColor ?? undefined) }}
						>
							{/* Keyed on the name so a remount replaces the text React lost track of while it was edited by hand. */}
							<p
								key={groupName}
								ref={titleRef}
								contentEditable={groupedBySections}
								suppressContentEditableWarning
								// The drag handle around the title starts a mouse drag on pointer down,
								// stopping it on the way down lets a click place the caret instead.
								onPointerDownCapture={groupedBySections ? (e) => e.stopPropagation() : undefined}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										e.preventDefault();
										e.currentTarget.blur();
									} else if (e.key === "Escape") {
										e.preventDefault();
										e.currentTarget.textContent = groupTitle;
										e.currentTarget.blur();
									}
								}}
								onBlur={groupedBySections ? (e) => submitTitle(e.currentTarget) : undefined}
								className={cn("ml-1 w-fit max-w-full rounded px-1 font-medium outline-none", groupedBySections && "focus:ring-primary/20 cursor-text focus:ring-2")}
							>
								{(() => {
									if (groupUnset) return groupTitle;

									if (group.group_type === "status") {
										return (
											<Badge color={group.status_color ?? undefined} icon={group.status_icon ?? undefined}>
												{groupTitle}
											</Badge>
										);
									}

									if (group.group_type === "field") {
										return (
											<Badge color={group.option_color ?? undefined} icon={group.option_icon ?? undefined}>
												{groupTitle}
											</Badge>
										);
									}

									if (group.group_type === "date") {
										return (
											<span className="flex items-center gap-2">
												<CalendarClock className="size-4" />
												{t(group.due === "overdue" ? "group.date-earlier" : dueBucketKey(group.due))}
											</span>
										);
									}

									if (group.group_type === "due") {
										return (
											<span className="flex items-center gap-2">
												<CalendarClock className={cn("size-4", group.due === "overdue" && "text-danger")} />
												{t(dueBucketKey(group.due))}
											</span>
										);
									}

									if (group.group_type === "assignee") {
										return (
											<div className="flex min-w-0 items-center gap-2">
												<UserAvatar
													className="size-7 shrink-0"
													user_id={group.user_id ?? undefined}
													first_name={group.first_name ?? undefined}
													last_name={group.last_name ?? undefined}
												/>

												<span className="block min-w-0 truncate text-sm">
													{group.first_name} {group.last_name}
												</span>
											</div>
										);
									}

									return groupTitle;
								})()}
							</p>
						</div>

						<div className="flex gap-1">
							{canAddTasks && (
								<Button size="icon-xs" variant="ghost" onClick={() => setNewTaskPosition("start")}>
									<Plus className="size-4" />
								</Button>
							)}

							{groupedBySections && (
								<Button size="icon-xs" variant="ghost" onClick={(e) => simulateRightClick(e)}>
									<EllipsisVertical className="size-4" />
								</Button>
							)}
						</div>
					</div>
				</TaskSectionContextMenu>

				{groupedBySections && (
					<Popover
						open={colorPickerOpen}
						onOpenChange={(open, details) => {
							setColorPickerOpen(open);
							if (open) return;

							if (details.reason === "escape-key") {
								setPickedColor(undefined);
							} else {
								submitColor();
							}
						}}
					>
						<PopoverContent anchor={titleRef} align="start" className="w-auto" finalFocus={false}>
							<ColorPicker value={pickedColor} onChange={setPickedColor} />
						</PopoverContent>
					</Popover>
				)}

				<div className="flex flex-col gap-2 overflow-auto">
					{newTaskPosition === "start" && <TaskBoardNewTask onSubmit={submitNewTask} />}
					<div className="flex flex-col gap-2">{children}</div>
					{newTaskPosition === "end" && <TaskBoardNewTask onSubmit={submitNewTask} />}

					<div className="flex flex-col gap-2">
						{group.has_more_tasks ? (
							<div ref={loaderRef} className="flex h-14 items-center justify-center">
								<Loader />
							</div>
						) : canAddTasks ? (
							<div
								onClick={() => setNewTaskPosition("end")}
								className={cn(
									"hover:bg-input/40 hover:text-foreground flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-2 text-sm font-medium transition hover:border-solid",
									groupTasks.length > 0 || newTaskPosition ? null : "my-3 py-8"
								)}
							>
								<Plus size={16} />
								{t("new-task")}
							</div>
						) : null}
					</div>
				</div>
			</div>
		</div>
	);
};
