// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { useState } from "react";
import { ListChecks, ChevronRight, Pencil, Trash2 } from "lucide-react";
import { useDraggable } from "@dnd-kit/react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { useCustomColorStyle } from "@/lib/common/color";
import { dateTimeToEndMinutes, dateTimeToMinutes, dateTimeToTime, formatDate, formatDisplayTime, withDateTimeMinutes } from "@/lib/common/dates";
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverDescription } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Input } from "@/components/ui/input";
import LexicalContent from "@/components/editor/lexical-content";
import { useGlobalDialog } from "@/context/dialog";
import { DraftPlannerEvent } from ".";

interface PlannerWeekEventProps {
	event: DraftPlannerEvent;
	displayStartTime: number;
	displayEndTime: number;
	minStart: number;
	maxEnd: number;
	onResize: (id: string, start: string, end: string, isComplete?: boolean) => void;
	/** Left out, the name and color of the event cannot be changed. An empty color takes the color off. */
	onEdit?: (id: string, changes: { event_name?: string; event_color?: string }) => void;
	/** Left out, the event cannot be deleted. */
	onDelete?: (id: string) => void;
	useAmPm: boolean;
	timeIncrements: number;
	containerRef: React.RefObject<HTMLDivElement | null>;
	isDragging?: boolean;
	isLocked?: boolean;
	column?: number;
	totalColumns?: number;
}

export default function PlannerWeekEvent({
	event,
	displayStartTime,
	displayEndTime,
	minStart,
	maxEnd,
	onResize,
	onEdit,
	onDelete,
	useAmPm,
	timeIncrements,
	containerRef,
	isDragging,
	isLocked = false,
	column = 0,
	totalColumns = 1
}: PlannerWeekEventProps) {
	const { i18n, t } = useTranslation("planner");
	const { setTaskSheet } = useGlobalDialog();
	const [open, setOpen] = useState(false);
	// The name being typed while renaming, null when the event is not being renamed.
	const [newName, setNewName] = useState<string | null>(null);
	// The color picked in the popover but not saved yet. It is saved once the
	// popover closes, so dragging through the custom picker is not a save per move.
	const [pickedColor, setPickedColor] = useState<string | null>(null);
	// A resize ends with a click on the event, which should not open the popover.
	const didResizeRef = React.useRef(false);

	const id = event.event_id ?? "";
	const canEdit = onEdit !== undefined && !isLocked;

	const { ref: draggableRef, handleRef } = useDraggable({
		id,
		disabled: isLocked
	});

	const startMinutes = dateTimeToMinutes(event.event_start);
	const endMinutes = dateTimeToEndMinutes(event.event_start, event.event_end);
	const totalMinutes = (displayEndTime - displayStartTime) * 60;
	const durationMinutes = endMinutes - startMinutes;

	// Overlapping events share the day column; each gets an equal-width lane.
	const columnWidth = 100 / totalColumns;

	const handleResizeStart = (e: React.PointerEvent, edge: "top" | "bottom") => {
		e.stopPropagation();
		e.preventDefault();

		const target = e.target as HTMLElement;
		target.setPointerCapture(e.pointerId);

		const initialY = e.clientY;
		didResizeRef.current = false;

		// Returns null when the pointer hasn't moved at least one time increment.
		const calculateNewTimes = (clientY: number) => {
			if (!containerRef.current) return null;

			const pixelsPerMinute = containerRef.current.clientHeight / totalMinutes;
			const deltaMinutes = Math.round((clientY - initialY) / pixelsPerMinute / timeIncrements) * timeIncrements;

			if (deltaMinutes === 0) return null;

			if (edge === "top") {
				return { newStart: Math.max(minStart, Math.min(startMinutes + deltaMinutes, endMinutes - timeIncrements)), newEnd: endMinutes };
			}

			return { newStart: startMinutes, newEnd: Math.min(maxEnd, Math.max(endMinutes + deltaMinutes, startMinutes + timeIncrements)) };
		};

		const handlePointerMove = (ev: PointerEvent) => {
			const result = calculateNewTimes(ev.clientY);
			if (!result) return;

			didResizeRef.current = true;
			onResize(id, withDateTimeMinutes(event.event_start, result.newStart), withDateTimeMinutes(event.event_start, result.newEnd), false);
		};

		const handlePointerUp = (ev: PointerEvent) => {
			target.releasePointerCapture(ev.pointerId);

			// Always finish with a completing call once something moved, even when
			// the pointer ends back at the original position.
			const result = calculateNewTimes(ev.clientY);
			if (result || didResizeRef.current) {
				const { newStart, newEnd } = result ?? { newStart: startMinutes, newEnd: endMinutes };
				onResize(id, withDateTimeMinutes(event.event_start, newStart), withDateTimeMinutes(event.event_start, newEnd), true);
			}

			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", handlePointerUp);
			window.removeEventListener("pointercancel", handlePointerUp);

			// The click that follows this pointer-up has been dispatched by the time the timer runs.
			setTimeout(() => {
				didResizeRef.current = false;
			}, 0);
		};

		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerUp);
		window.addEventListener("pointercancel", handlePointerUp);
	};

	const saveNewName = () => {
		if (newName !== null && newName.trim() !== "" && newName.trim() !== event.event_name) {
			onEdit?.(id, { event_name: newName.trim() });
		}
		setNewName(null);
	};

	const savePickedColor = () => {
		if (pickedColor !== null && pickedColor !== (event.event_color ?? "")) {
			onEdit?.(id, { event_color: pickedColor });
		}
		setPickedColor(null);
	};

	return (
		<Popover
			open={open}
			onOpenChange={(nextOpen, details) => {
				if (nextOpen && didResizeRef.current) return;

				if (!nextOpen && details.reason === "escape-key") {
					setPickedColor(null);
				} else {
					savePickedColor();
				}

				setOpen(nextOpen);
				setNewName(null);
			}}
		>
			<PopoverTrigger
				ref={draggableRef}
				style={{
					top: `${((startMinutes - displayStartTime * 60) / totalMinutes) * 100}%`,
					// One pixel short, so events that follow each other don't touch.
					height: `calc(${(durationMinutes / totalMinutes) * 100}% - 1px)`,
					left: `calc(${column * columnWidth}% + 0.125rem)`,
					width: `calc(${columnWidth}% - 0.25rem)`
				}}
				className={cn(
					"absolute isolate min-h-4 rounded-lg shadow-xs transition-shadow hover:shadow-md",
					"ring-background focus-visible:ring-notice ring-1 focus-visible:ring-2 focus-visible:outline-hidden",
					open && "shadow-md",
					isDragging && "opacity-0"
				)}
			>
				<div ref={handleRef} className={cn("absolute inset-0 z-10", isLocked ? "cursor-pointer" : "cursor-grab active:cursor-grabbing")} />

				{/* The picked color is previewed on the card until the popover closes. */}
				<TimeSpanCard event={pickedColor === null ? event : { ...event, event_color: pickedColor }} useAmPm={useAmPm} />

				{!isLocked && (
					<>
						<div className="absolute top-0 right-0 left-0 z-20 h-1.5 cursor-row-resize touch-none" onPointerDown={(e) => handleResizeStart(e, "top")} />
						<div className="absolute right-0 bottom-0 left-0 z-20 h-1.5 cursor-row-resize touch-none" onPointerDown={(e) => handleResizeStart(e, "bottom")} />
					</>
				)}
			</PopoverTrigger>

			<PopoverContent side="right" align="start" className="w-80 max-w-[calc(100vw-1rem)] gap-3 p-3">
				<PopoverHeader>
					{newName === null ? (
						<div className="flex items-start gap-1">
							<PopoverTitle className="min-w-0 flex-1 text-base wrap-break-word">{event.event_name || t("untitled")}</PopoverTitle>
							{canEdit && (
								<Button variant="ghost-muted" size="icon-xs" aria-label={t("rename")} onClick={() => setNewName(event.event_name)}>
									<Pencil />
								</Button>
							)}
							{onDelete && !isLocked && (
								<Button
									variant="ghost-muted"
									size="icon-xs"
									aria-label={t("delete")}
									onClick={() => {
										setOpen(false);
										onDelete(id);
									}}
								>
									<Trash2 />
								</Button>
							)}
						</div>
					) : (
						<Input
							autoFocus
							aria-label={t("event-name")}
							placeholder={t("event-name-placeholder")}
							className="h-8"
							value={newName}
							onChange={(e) => setNewName(e.target.value)}
							onBlur={saveNewName}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									saveNewName();
								}
								if (e.key === "Escape") {
									e.stopPropagation();
									setNewName(null);
								}
							}}
						/>
					)}
					<p className="text-foreground-muted text-sm">
						{formatDate(event.event_start, event.event_end, { hour: true, minute: true, weekday: true, year: false, language: i18n.language, useAmPm })}
					</p>
				</PopoverHeader>

				{canEdit && (
					<div className="flex flex-col gap-1.5">
						<span className="text-foreground-muted text-xs">{t("color")}</span>
						<ColorPicker none value={pickedColor ?? event.event_color ?? ""} onChange={setPickedColor} />
					</div>
				)}

				{event.event_description && (
					<PopoverDescription className="bg-background-elevated text-foreground rounded-md p-2">
						<LexicalContent content={event.event_description} />
					</PopoverDescription>
				)}

				{event.task_id && event.task_name && (
					<div className="flex flex-col gap-1">
						<span className="text-foreground-muted text-xs">{t("linked-task")}</span>
						<button
							type="button"
							onClick={() => {
								setOpen(false);
								setTaskSheet({
									open: true,
									taskId: event.task_id ?? undefined
								});
							}}
							className="hover:bg-background-elevated flex cursor-pointer items-center gap-2 rounded-md border p-2 text-left transition-colors"
						>
							<ListChecks className="text-foreground-muted h-4 w-4 shrink-0" />
							<span className="min-w-0 flex-1 truncate text-sm">{event.task_name}</span>
							<ChevronRight className="text-foreground-muted h-4 w-4 shrink-0" />
						</button>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}

/** Renders an event as a card that fills its parent: name and times below each other when it is high enough, otherwise on one line. */
export function TimeSpanCard({ event, useAmPm, isInvalid = false }: { event: DraftPlannerEvent; useAmPm: boolean; isInvalid?: boolean }) {
	const { t } = useTranslation("planner");

	// Sets the border, background and text color of an event that has a color.
	// The background is solid, because the calendar grid would show through a tint.
	const colorStyle = useCustomColorStyle(isInvalid ? undefined : (event.event_color ?? undefined), { solidBackground: true });
	const hasColor = colorStyle.backgroundColor !== undefined;

	return (
		<div
			className={cn(
				"[container-type:size] relative h-full w-full overflow-hidden rounded-lg border text-xs",
				!hasColor && (isInvalid ? "bg-danger-light border-danger/30 text-danger-dark" : "bg-notice-light border-notice/30 text-notice-dark")
			)}
			style={colorStyle}
		>
			<div className="flex h-full items-center gap-x-1.5 px-2 text-left leading-4 [@container(min-height:2.25rem)]:flex-col [@container(min-height:2.25rem)]:items-start [@container(min-height:2.25rem)]:py-1.5">
				<p className="max-w-full shrink-0 truncate font-semibold [@container(min-height:4.5rem)]:line-clamp-2 [@container(min-height:4.5rem)]:whitespace-normal">
					{event.task_id && <ListChecks className="mr-1 mb-0.5 inline h-3 w-3" />}
					{event.event_name || t("untitled")}
				</p>
				<p className="max-w-full truncate tabular-nums opacity-70">
					{formatDisplayTime(dateTimeToTime(event.event_start), useAmPm)} – {formatDisplayTime(dateTimeToTime(event.event_end), useAmPm)}
				</p>
			</div>
		</div>
	);
}
