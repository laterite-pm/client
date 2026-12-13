// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { useMemo } from "react";
import { Clock, ListChecks, ChevronRight } from "lucide-react";
import { useDraggable } from "@dnd-kit/react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { dateTimeToMinutes, dateTimeToTime, formatDate, formatDisplayTime, withDateTimeMinutes } from "@/lib/common/dates";
import { Popover, PopoverTrigger, PopoverContent, PopoverHeader, PopoverTitle, PopoverDescription } from "@/components/ui/popover";
import LexicalContent from "@/components/editor/lexical-content";
import { useGlobalDialog } from "@/context/dialog";
import { DraftPlannerEvent, TimeSpan } from ".";

interface PlannerWeekEventProps {
	event: DraftPlannerEvent;
	displayStartTime: number;
	displayEndTime: number;
	minStart: number;
	maxEnd: number;
	onResize: (id: string, start: string, end: string, isComplete?: boolean) => void;
	useAmPm: boolean;
	timeIncrements: number;
	containerRef: React.RefObject<HTMLDivElement | null>;
	isDragging?: boolean;
	isLocked?: boolean;
	slotClassName?: string;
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
	useAmPm,
	timeIncrements,
	containerRef,
	isDragging,
	isLocked = false,
	slotClassName = "bg-background-elevated",
	column = 0,
	totalColumns = 1
}: PlannerWeekEventProps) {
	const { i18n, t } = useTranslation("planner");
	const { setTaskSheet } = useGlobalDialog();

	const span = useMemo<TimeSpan>(
		() => ({
			id: event.event_id ?? "",
			event_start: event.event_start,
			event_end: event.event_end
		}),
		[event]
	);

	const { ref: draggableRef, handleRef } = useDraggable({
		id: span.id,
		data: span,
		disabled: isLocked
	});

	const startMinutes = dateTimeToMinutes(span.event_start);
	const endMinutes = dateTimeToMinutes(span.event_end);
	const totalMinutes = (displayEndTime - displayStartTime) * 60;
	const startOffset = displayStartTime * 60;
	const durationMinutes = endMinutes - startMinutes;

	// Overlapping events share the day column; each gets an equal-width lane.
	const columnWidth = 100 / totalColumns;
	const leftPosition = column * columnWidth;

	const style: React.CSSProperties = {
		top: `${((startMinutes - startOffset) / totalMinutes) * 100}%`,
		height: `${(durationMinutes / totalMinutes) * 100}%`,
		left: `calc(${leftPosition}% + 0.25rem)`,
		width: `calc(${columnWidth}% - 0.5rem)`,
		right: "auto"
	};

	const handleResizeStart = (e: React.PointerEvent, edge: "top" | "bottom") => {
		if (isLocked) return;
		e.stopPropagation();
		e.preventDefault();

		const target = e.target as HTMLElement;
		target.setPointerCapture(e.pointerId);

		const initialY = e.clientY;
		const initialStart = startMinutes;
		const initialEnd = endMinutes;
		let didResize = false;

		// Returns null when the pointer hasn't moved at least one time increment.
		const calculateNewTimes = (clientY: number) => {
			if (!containerRef.current) return null;

			const containerHeight = containerRef.current.clientHeight;
			const pixelsPerMinute = containerHeight / totalMinutes;
			const deltaY = clientY - initialY;
			const deltaMinutes = Math.round(deltaY / pixelsPerMinute / timeIncrements) * timeIncrements;

			if (deltaMinutes === 0) return null;

			let newStart = initialStart;
			let newEnd = initialEnd;

			if (edge === "top") {
				newStart += deltaMinutes;
				if (newStart < minStart) newStart = minStart;
				if (newStart >= newEnd - timeIncrements) newStart = newEnd - timeIncrements;
			} else {
				newEnd += deltaMinutes;
				if (newEnd > maxEnd) newEnd = maxEnd;
				if (newEnd <= newStart + timeIncrements) newEnd = newStart + timeIncrements;
			}

			return { newStart, newEnd };
		};

		const handlePointerMove = (ev: PointerEvent) => {
			const result = calculateNewTimes(ev.clientY);
			if (!result) return;

			didResize = true;
			onResize(span.id, withDateTimeMinutes(span.event_start, result.newStart), withDateTimeMinutes(span.event_end, result.newEnd), false);
		};

		const handlePointerUp = (ev: PointerEvent) => {
			target.releasePointerCapture(ev.pointerId);

			// Always finish with a completing call once something moved, even when
			// the pointer ends back at the original position.
			const result = calculateNewTimes(ev.clientY);
			if (result || didResize) {
				const { newStart, newEnd } = result ?? { newStart: initialStart, newEnd: initialEnd };
				onResize(span.id, withDateTimeMinutes(span.event_start, newStart), withDateTimeMinutes(span.event_end, newEnd), true);
			}

			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", handlePointerUp);
		};

		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerUp);
	};

	const canResize = !isLocked;

	return (
		<Popover>
			<PopoverTrigger
				ref={draggableRef}
				style={style}
				className={cn(
					"group absolute touch-none overflow-hidden rounded border-l p-3 text-xs shadow-sm",
					slotClassName,
					isDragging && "opacity-0",
					isLocked && "bg-background-surface/50 cursor-default border-dashed opacity-60"
				)}
			>
				{canResize && <div className="absolute top-0 right-0 left-0 z-20 -mt-2 h-4 cursor-row-resize" onPointerDown={(e) => handleResizeStart(e, "top")} />}
				<div className="group-hover:bg-primary/50 absolute top-0 right-0 left-0 h-1 rounded-t-sm bg-transparent" />

				<div ref={handleRef} className={cn("absolute inset-0 top-2 bottom-2 z-10", canResize ? "cursor-grab active:cursor-grabbing" : "cursor-default")} />

				<TimeSpanCard event={event} useAmPm={useAmPm} duration={durationMinutes / 60} />

				{canResize && <div className="absolute right-0 bottom-0 left-0 z-20 -mb-2 h-4 cursor-row-resize" onPointerDown={(e) => handleResizeStart(e, "bottom")} />}
				<div className="group-hover:bg-primary/20 absolute right-0 bottom-0 left-0 h-1 rounded-b-sm bg-transparent" />
			</PopoverTrigger>

			<PopoverContent side="right" align="start" className="gap-3">
				<PopoverHeader>
					<PopoverTitle className="text-base">{event.event_name}</PopoverTitle>
					<p className="text-sm opacity-60">
						{formatDate(event.event_start, event.event_end, { hour: true, minute: true, weekday: true, language: i18n.language, useAmPm })}
					</p>
				</PopoverHeader>

				{event.event_description && (
					<PopoverDescription className="bg-background-elevated text-foreground rounded p-2">
						<LexicalContent content={event.event_description} />
					</PopoverDescription>
				)}

				{event.task_id && event.task_name && (
					<div className="flex flex-col gap-1">
						<span className="text-foreground-muted text-xs">{t("linked-task")}</span>
						<div
							onClick={() =>
								setTaskSheet({
									open: true,
									taskId: event.task_id ?? undefined
								})
							}
							className="hover:bg-background-elevated bg-background-overlay flex cursor-pointer items-center gap-2 rounded border p-2 transition-colors"
						>
							<ListChecks className="h-4 w-4 shrink-0 opacity-60" />
							<span className="flex-1 text-sm">{event.task_name}</span>
							<ChevronRight className="h-4 w-4 shrink-0 opacity-40" />
						</div>
					</div>
				)}
			</PopoverContent>
		</Popover>
	);
}

export function TimeSpanCard({ event, useAmPm, duration }: { event: DraftPlannerEvent; useAmPm: boolean; duration: number }) {
	return (
		<div className="items-between relative flex h-full w-full flex-col">
			<div className="flex flex-col gap-0.5 text-left">
				<p className="mb-2 text-sm font-semibold">{event.event_name}</p>

				<div className="flex items-center gap-0.5">
					<Clock className="h-2 w-2" />
					<p className="leading-none">
						{formatDisplayTime(dateTimeToTime(event.event_start), useAmPm)} - {formatDisplayTime(dateTimeToTime(event.event_end), useAmPm)}
					</p>
					<span className="text-[10px] opacity-80">({duration.toFixed(1).replace(".0", "")}h)</span>
				</div>
			</div>
		</div>
	);
}
