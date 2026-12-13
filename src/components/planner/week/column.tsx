// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import React from "react";
import { useDroppable } from "@dnd-kit/react";
import { dateTimeToEndMinutes, dateTimeToMinutes } from "@/lib/common/dates";
import useCalendarWeek from "@/lib/common/planner/use-calendar-week";
import { cn } from "@/lib/common/utils";
import PlannerWeekEvent from "./time-span";
import PlaceholderEvent from "./placeholder";
import { PlannerDragContext, DraftPlannerEvent, TimeSpan } from ".";

interface DayColumnProps {
	dateKey: string;
	displayStartTime: number;
	displayEndTime: number;
	timeIncrements: number;
	events: DraftPlannerEvent[];
	disabledEvents?: TimeSpan[];
	onCreate: (dateKey: string, start: number, end: number) => void;
	onResize: (id: string, start: string, end: string, isComplete?: boolean) => void;
	onEdit?: (id: string, changes: { event_name?: string; event_color?: string }) => void;
	onDelete?: (id: string) => void;
	/** What may be done to the events in this column. */
	canCreate?: boolean;
	canUpdate?: boolean;
	canDelete?: boolean;
	useAmPm: boolean;
	isDayDisabled?: boolean;
	isWeekend?: boolean;
	/** Minutes since midnight to draw the current time at, left out on every day but today. */
	nowMinutes?: number;
	placeholderEvent?: DraftPlannerEvent | null;
	onPlaceholderConfirm?: (title: string, description: Record<string, any> | null, color: string) => void;
	onPlaceholderUpdate?: (start: string, end: string) => void;
	onPlaceholderDismiss?: () => void;
}

interface LayoutEvent extends DraftPlannerEvent {
	column: number;
	totalColumns: number;
}

// Assigns overlapping events to side-by-side columns: events are grouped into
// clusters of (transitively) overlapping events, and within each cluster every
// event gets the first column whose previous event ended before it starts.
function computeOverlappingLayout(events: DraftPlannerEvent[]): LayoutEvent[] {
	if (events.length === 0) return [];

	const sorted = [...events].sort((a, b) => {
		const startDiff = dateTimeToMinutes(a.event_start) - dateTimeToMinutes(b.event_start);
		if (startDiff !== 0) return startDiff;
		return dateTimeToEndMinutes(a.event_start, a.event_end) - dateTimeToEndMinutes(b.event_start, b.event_end);
	});

	const overlapGroups: DraftPlannerEvent[][] = [];
	let currentGroup: DraftPlannerEvent[] = [];
	let currentGroupEnd = -Infinity;

	for (const event of sorted) {
		const eventStart = dateTimeToMinutes(event.event_start);
		const eventEnd = dateTimeToEndMinutes(event.event_start, event.event_end);

		if (currentGroup.length > 0 && eventStart >= currentGroupEnd) {
			overlapGroups.push(currentGroup);
			currentGroup = [];
			currentGroupEnd = -Infinity;
		}

		currentGroup.push(event);
		currentGroupEnd = Math.max(currentGroupEnd, eventEnd);
	}

	if (currentGroup.length > 0) {
		overlapGroups.push(currentGroup);
	}

	const eventLayouts = new Map<string, { column: number; totalColumns: number }>();

	for (const group of overlapGroups) {
		const lanes: { end: number; events: DraftPlannerEvent[] }[] = [];

		for (const event of group) {
			const eventStart = dateTimeToMinutes(event.event_start);
			const eventEnd = dateTimeToEndMinutes(event.event_start, event.event_end);

			let placedInLane = false;
			for (let i = 0; i < lanes.length; i++) {
				if (lanes[i].end <= eventStart) {
					lanes[i].end = eventEnd;
					lanes[i].events.push(event);
					placedInLane = true;
					break;
				}
			}

			if (!placedInLane) {
				lanes.push({ end: eventEnd, events: [event] });
			}
		}

		const totalColumns = lanes.length;

		for (let i = 0; i < lanes.length; i++) {
			for (const event of lanes[i].events) {
				if (event.event_id) {
					eventLayouts.set(event.event_id, { column: i, totalColumns });
				}
			}
		}
	}

	return sorted.map((event) => {
		const layout = eventLayouts.get(event.event_id ?? "")!;
		return { ...event, column: layout.column, totalColumns: layout.totalColumns };
	});
}

export default function DayColumn({
	dateKey,
	displayStartTime,
	displayEndTime,
	timeIncrements,
	events,
	disabledEvents = [],
	onCreate,
	onResize,
	onEdit,
	onDelete,
	canCreate = true,
	canUpdate = true,
	canDelete = false,
	useAmPm,
	isDayDisabled = false,
	isWeekend = false,
	nowMinutes,
	placeholderEvent,
	onPlaceholderConfirm,
	onPlaceholderUpdate,
	onPlaceholderDismiss
}: DayColumnProps) {
	const containerRef = React.useRef<HTMLDivElement | null>(null);
	const context = React.useContext(PlannerDragContext);

	// The column is a drop target so drags can detect which day they are over.
	const { ref: droppableRef } = useDroppable({
		id: `day-${dateKey}`,
		disabled: isDayDisabled
	});

	const mergedRef = React.useCallback(
		(node: HTMLDivElement | null) => {
			containerRef.current = node;
			droppableRef(node);
		},
		[droppableRef]
	);

	const { isCreating, creationStart, currentMouseY, totalMinutes, startOffset, handlePointerDown, handleClick } = useCalendarWeek({
		containerRef,
		timeIncrements,
		displayStartTime,
		displayEndTime,
		events,
		disabledEvents,
		onCreate,
		dateKey,
		isDayDisabled: isDayDisabled || !canCreate
	});

	const showGhost = context?.activeId && context.overDateKey === dateKey && containerRef.current && !isDayDisabled;
	const ghostStyle = React.useMemo(() => {
		if (!showGhost || !context?.activeSpan || !containerRef.current) return null;

		const span = context.activeSpan;
		const containerHeight = containerRef.current.clientHeight;
		const pixelsPerMinute = containerHeight / totalMinutes;

		const deltaMinutesRaw = context.transformY / pixelsPerMinute;
		const deltaMinutes = Math.round(deltaMinutesRaw / timeIncrements) * timeIncrements;

		const originalStart = dateTimeToMinutes(span.event_start);
		const duration = dateTimeToEndMinutes(span.event_start, span.event_end) - originalStart;
		const newStart = originalStart + deltaMinutes;

		return {
			top: `${((newStart - startOffset) / totalMinutes) * 100}%`,
			height: `${(duration / totalMinutes) * 100}%`
		};
	}, [context?.activeId, context?.transformY, context?.activeSpan, context?.overDateKey, timeIncrements, totalMinutes, startOffset, showGhost]);

	return (
		<div
			ref={mergedRef}
			className={cn("relative isolate min-w-25 flex-1 border-r last:border-r-0", isWeekend && "bg-background-surface/50", !isDayDisabled && canCreate && "cursor-cell")}
			onPointerDown={handlePointerDown}
			onClick={handleClick}
		>
			{isDayDisabled && <div className="bg-background-surface/60 bg-striped pointer-events-none absolute inset-0 z-20" />}

			{disabledEvents.map((disabled, i) => {
				const startMins = dateTimeToMinutes(disabled.event_start);
				const endMins = dateTimeToEndMinutes(disabled.event_start, disabled.event_end);
				const duration = endMins - startMins;

				return (
					<div
						key={`disabled-${i}`}
						className="bg-background-surface/60 bg-striped pointer-events-none absolute right-0 left-0 z-0"
						style={{
							top: `${((startMins - startOffset) / totalMinutes) * 100}%`,
							height: `${(duration / totalMinutes) * 100}%`
						}}
					/>
				);
			})}

			{ghostStyle && (
				<div
					className={cn(
						"pointer-events-none absolute right-0.5 left-0.5 z-0 rounded-lg border border-dashed transition-all duration-100 ease-out",
						context?.isDropValid ? "bg-notice/10 border-notice/50" : "bg-danger/5 border-danger/40"
					)}
					style={ghostStyle}
				/>
			)}

			{computeOverlappingLayout(events).map((event) => (
				<PlannerWeekEvent
					key={event.event_id ?? ""}
					event={event}
					displayStartTime={displayStartTime}
					displayEndTime={displayEndTime}
					minStart={startOffset}
					maxEnd={displayEndTime * 60}
					onResize={onResize}
					onEdit={canUpdate ? onEdit : undefined}
					onDelete={canDelete ? onDelete : undefined}
					useAmPm={useAmPm}
					timeIncrements={timeIncrements}
					containerRef={containerRef}
					isDragging={context?.activeId === event.event_id}
					isLocked={isDayDisabled || !canUpdate}
					column={event.column}
					totalColumns={event.totalColumns}
				/>
			))}

			{nowMinutes !== undefined && (
				<div className="pointer-events-none absolute right-0 left-0 z-20 flex items-center" style={{ top: `${((nowMinutes - startOffset) / totalMinutes) * 100}%` }}>
					<div className="bg-danger -mt-px -ml-1 size-2 rounded-full" />
					<div className="bg-danger -mt-px h-0.5 flex-1" />
				</div>
			)}

			{placeholderEvent && (
				<PlaceholderEvent
					event={placeholderEvent}
					displayStartTime={displayStartTime}
					displayEndTime={displayEndTime}
					useAmPm={useAmPm}
					onConfirm={onPlaceholderConfirm}
					onUpdate={onPlaceholderUpdate}
					onDismiss={onPlaceholderDismiss}
				/>
			)}

			{isCreating && creationStart !== null && currentMouseY !== null && (
				<div
					className="bg-primary/10 border-primary pointer-events-none absolute right-1 left-1 z-20 rounded-lg border border-dashed"
					style={{
						top: `${((Math.min(creationStart, currentMouseY) - startOffset) / totalMinutes) * 100}%`,
						height: `${(Math.abs(currentMouseY - creationStart) / totalMinutes) * 100}%`
					}}
				/>
			)}
		</div>
	);
}
