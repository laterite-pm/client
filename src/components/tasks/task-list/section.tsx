// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useTaskList } from "./context";
import { useEffect, useRef, useState } from "react";
import { CalendarClock, ChevronDown, EllipsisVertical, Plus } from "lucide-react";
import { cn, focusAndSelectElement, simulateRightClick } from "@/lib/common/utils";
import { CollisionPriority } from "@dnd-kit/abstract";
import { useSortable } from "@dnd-kit/react/sortable";
import { useDroppable } from "@dnd-kit/react";
import { closestCenter } from "@dnd-kit/collision";
import { useTranslation } from "react-i18next";
import { TaskSectionContextMenu } from "../task-context-menu";
import { Button } from "@/components/ui/button";
import { useTasks } from "@/lib/common/tasks/usetasks";
import { useTaskSection } from "@/lib/common/tasks/usetasksection";
import { toast } from "sonner";
import { useShortcut } from "@/context/shortcuts";
import { TaskListNewTask } from "./new-task";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { taskSectionsQueryKey, useLoadAdditionalTasks } from "../query";
import { dueBucketKey, taskGroupDetails, TaskGroup } from "@/lib/common/tasks/groups";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent } from "@/components/ui/popover";
import { ColorPicker } from "@/components/ui/color-picker";
import { UserAvatar } from "@/components/ui/avatar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";
import { Loader } from "@/components/ui/loader";

interface TaskListSectionProps {
	children?: React.ReactNode;
	group: TaskGroup;
	index: number;
	newTaskRequest?: number;
	setSectionPlaceholderPosition: React.Dispatch<React.SetStateAction<number | null>>;
	collapsed: boolean;
	onCollapsedChange: (collapsed: boolean) => void;
}

export const TaskListSection: React.FC<TaskListSectionProps> = ({ children, group, index, newTaskRequest, setSectionPlaceholderPosition, collapsed, onCollapsedChange }) => {
	const { associatedId, associationType, filters, displayStyle, showCheckboxes } = useTaskList();
	const { t } = useTranslation(["tasks", "common"]);
	const [newTaskPosition, setNewTaskPosition] = useState<"start" | "end" | null>(null);
	const titleRef = useRef<HTMLHeadingElement>(null);
	const [colorPickerOpen, setColorPickerOpen] = useState(false);
	const [pickedColor, setPickedColor] = useState<string>();
	const { newTask } = useTasks(associatedId);
	const { update } = useTaskSection();
	const queryClient = useQueryClient();
	const loadAdditional = useLoadAdditionalTasks(associatedId, associationType, filters);
	const groupedBySections = group.group_type === "sections";
	const { id: groupId, name: groupName, color: groupColor, unset: groupUnset } = taskGroupDetails(group);
	const groupTasks = group.tasks ?? [];
	const hasTasks = groupTasks.length > 0;
	const auth = useAuth();
	const { data: permissions } = useQuery(mePermissionsQueryOptions(associatedId, auth));

	// TODO temporary: creating a task is only wired up for sections, the other
	// groupings have nowhere to put a new task yet, so their add buttons are kept
	// out of the way until that lands.
	const canAddTasks = groupedBySections && permissionMatch(permissions?.data, "tasks:create");

	const [loaderInView, setLoaderInView] = useState(false);
	const loaderRef = useIntersectionObserver({
		onIntersect: () => setLoaderInView(true),
		onLeave: () => setLoaderInView(false)
	});

	useEffect(() => {
		if (loaderInView && group.has_more_tasks && !loadAdditional.isPending) loadAdditional.mutate(groupId);
	}, [loaderInView, group, loadAdditional.isPending]);

	const { isDragging, ref } = useSortable({
		id: groupId,
		accept: ["taskSection", "task"],
		collisionPriority: CollisionPriority.Low,
		collisionDetector: closestCenter,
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

	const startNewTask = (position: "start" | "end") => {
		if (collapsed) onCollapsedChange(false);
		setNewTaskPosition(position);
	};

	useShortcut("new-task", () => {
		if (index === 0 && canAddTasks) startNewTask("end");
	});

	useEffect(() => {
		if (newTaskRequest && canAddTasks) startNewTask("end");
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
		<div
			ref={ref}
			className={cn(
				// Clip instead of hidden, which would make the section the box its sticky task column sticks to.
				"overflow-clip transition-all",
				displayStyle === "open" && index > 0 && "mt-3",
				displayStyle === "open" && isDragging && "px-3",
				displayStyle === "boxed" && (isDragging ? "px-10" : "px-7"),
				displayStyle === "sheet" && isDragging && "px-3"
			)}
		>
			<div
				ref={hasTasks ? undefined : droppableRef}
				className={cn(
					"bg-background w-full",
					displayStyle === "open" && "mt-6",
					displayStyle === "open" && isDragging && "bg-background-surface overflow-clip rounded border",
					displayStyle === "boxed" && "mt-4 overflow-clip rounded-xl border",
					displayStyle === "boxed" && isDragging && "border-primary",
					displayStyle === "sheet" && "border-b",
					displayStyle === "sheet" && isDragging && "border-primary border"
				)}
			>
				<TaskSectionContextMenu
					disabled={!groupedBySections}
					orientation="vertical"
					onRename={() => focusAndSelectElement(titleRef.current)}
					onChangeColor={() => {
						setPickedColor(groupColor ?? undefined);
						setColorPickerOpen(true);
					}}
					onNewSection={(placement) => setSectionPlaceholderPosition(placement === "before" ? index : index + 1)}
				>
					<div
						className={cn(
							"flex cursor-grab",
							displayStyle === "open" && "bg-background h-10 px-7",
							displayStyle === "boxed" && "bg-background-surface h-10",
							displayStyle === "sheet" && "bg-background-surface h-9"
						)}
					>
						<div
							className={cn("group sticky left-0 flex items-center gap-2 pr-3 pl-2")}
							style={{ width: "var(--task-list-column-task)", minWidth: "var(--task-list-column-task)" }}
						>
							{hasTasks ? (
								<Button variant="ghost" size="icon-xs" onClick={() => onCollapsedChange(!collapsed)}>
									<ChevronDown className={cn("size-4 transition-transform duration-200", collapsed && "-rotate-90")} />
								</Button>
							) : canAddTasks ? (
								<Button
									size="icon-xs"
									variant="ghost"
									onClick={(event) => {
										event.stopPropagation();
										startNewTask("start");
									}}
								>
									<Plus className="size-3.5" />
								</Button>
							) : null}

							<div className="flex items-center gap-2">
								{(() => {
									if (groupUnset) {
										return (
											<>
												<div className="bg-background-overlay h-4 w-1 rounded-xs" />
												<h3 className="text-sm font-medium">{groupTitle}</h3>
											</>
										);
									}

									if (group.group_type === "sections") {
										return (
											<>
												<div className="bg-foreground-muted/40 h-4 w-1 rounded-xs" style={{ backgroundColor: pickedColor ?? groupColor ?? undefined }} />
												<h3
													key={groupName}
													ref={titleRef}
													onClick={(e) => e.stopPropagation()}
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
													onFocus={(e) => (e.currentTarget.spellcheck = true)}
													onBlur={(e) => {
														e.currentTarget.spellcheck = false;
														submitTitle(e.currentTarget);
													}}
													contentEditable
													spellCheck={false}
													suppressContentEditableWarning
													className="focus:bg-background focus:ring-primary/40 -mx-1 cursor-text rounded px-1 text-sm font-medium outline-none focus:ring-2"
												>
													{groupTitle}
												</h3>
											</>
										);
									}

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
										return <h3 className="text-sm font-medium">{t(group.due === "overdue" ? "group.date-earlier" : dueBucketKey(group.due))}</h3>;
									}

									if (group.group_type === "due") {
										return (
											<div className="flex items-center gap-2">
												{group.due === "overdue" && <CalendarClock className="text-danger size-3" />}
												<h3 className={cn("text-sm font-medium", group.due === "tomorrow" && "text-warning", group.due === "overdue" && "text-danger")}>
													{t(dueBucketKey(group.due))}
												</h3>
											</div>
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

									return (
										<>
											<div className="bg-background-overlay h-4 w-1 rounded-xs" />
											<h3 className="text-sm font-medium">{groupTitle}</h3>
										</>
									);
								})()}
							</div>

							<span className="text-sm">({groupTasks.length})</span>

							<div className="ms-2 flex opacity-0 transition-opacity group-hover:opacity-100">
								{hasTasks && canAddTasks && (
									<Button
										size="icon-xs"
										variant="ghost"
										onClick={(event) => {
											event.stopPropagation();
											startNewTask("start");
										}}
									>
										<Plus className="size-3.5" />
									</Button>
								)}

								{groupedBySections && (
									<Button
										size="icon-xs"
										variant="ghost"
										onClick={(e) => {
											e.stopPropagation();
											simulateRightClick(e);
										}}
									>
										<EllipsisVertical className="size-3.5" />
									</Button>
								)}
							</div>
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

				<div className={cn("grid transition-all duration-100", collapsed ? "grid-rows-[0fr] opacity-0" : "grid-rows-[1fr] opacity-100")}>
					<div className={cn("relative min-h-0", collapsed && "overflow-hidden")}>
						{displayStyle === "open" && (
							<div className={cn("from-background absolute top-0 bottom-0 left-0 z-20 bg-linear-to-r from-20% to-transparent", showCheckboxes ? "w-10" : "w-15")} />
						)}

						<div className="divide-border divide-y">
							{newTaskPosition === "start" && <TaskListNewTask onSubmit={submitNewTask} />}
							{children}
							{newTaskPosition === "end" && <TaskListNewTask onSubmit={submitNewTask} />}
							{!newTaskPosition && hasTasks && group.has_more_tasks && (
								<div ref={loaderRef} className={cn("border-border bg-background flex h-22 items-center justify-center", displayStyle === "open" && "border-r")}>
									<Loader />
								</div>
							)}

							{!newTaskPosition && hasTasks && !group.has_more_tasks && canAddTasks && (
								<div
									onClick={() => startNewTask("end")}
									className="text-foreground-muted hover:bg-background-elevated group flex cursor-pointer flex-row text-sm transition"
								>
									<div
										className={cn(
											"group-hover:bg-background-elevated border-border bg-background z-10 w-full",
											displayStyle === "open" && "border-r px-7 py-2",
											displayStyle === "boxed" && "py-2",
											displayStyle === "sheet" && "py-1.5"
										)}
									>
										{displayStyle === "sheet" ? (
											<div className="sticky left-0 flex w-max items-center gap-7 pl-4">
												<Plus className="size-4" />
												{t("new-task")}
											</div>
										) : (
											<div className={cn("sticky left-0 flex w-max items-center gap-2", displayStyle === "open" && !showCheckboxes ? "pl-9" : "pl-4")}>
												<Plus className="size-4" />
												{t("new-task")}
											</div>
										)}
									</div>
								</div>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
};
