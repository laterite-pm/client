// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import React, { useEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/react";
import { parseISO, setHours, setMinutes } from "date-fns";
import { dateTimeToMinutes, formatDisplayTime, dateTimeToTime, timeToMinutes, minutesToTime } from "@/lib/common/dates";
import useCalendarWeek from "@/lib/common/planner/use-calendar-week";
import { cn } from "@/lib/common/utils";
import PlannerWeekEvent from "./time-span";
import { PlannerDragContext, DraftPlannerEvent, TimeSpan } from ".";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { DatePicker } from "@/components/ui/datepicker";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import Editor from "@/components/editor";

const timeOptions = Array.from({ length: 48 }, (_, i) => minutesToTime(i * 30));

interface DayColumnProps {
	dateKey: string;
	displayStartTime: number;
	displayEndTime: number;
	timeIncrements: number;
	events: DraftPlannerEvent[];
	disabledEvents?: TimeSpan[];
	onCreate: (dateKey: string, start: number, end: number) => void;
	onResize: (id: string, start: string, end: string, isComplete?: boolean) => void;
	useAmPm: boolean;
	isDayDisabled?: boolean;
	placeholderEvent?: DraftPlannerEvent | null;
	onPlaceholderConfirm?: (title: string, description: Record<string, any> | null) => void;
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
		return dateTimeToMinutes(a.event_end) - dateTimeToMinutes(b.event_end);
	});

	const overlapGroups: DraftPlannerEvent[][] = [];
	let currentGroup: DraftPlannerEvent[] = [];
	let currentGroupEnd = -Infinity;

	for (const event of sorted) {
		const eventStart = dateTimeToMinutes(event.event_start);
		const eventEnd = dateTimeToMinutes(event.event_end);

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
			const eventEnd = dateTimeToMinutes(event.event_end);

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
	useAmPm,
	isDayDisabled = false,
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

	const { isCreating, creationStart, currentMouseY, totalMinutes, startOffset, handlePointerDown } = useCalendarWeek({
		containerRef,
		timeIncrements,
		displayStartTime,
		displayEndTime,
		events,
		disabledEvents,
		onCreate,
		dateKey,
		isDayDisabled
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
		const duration = dateTimeToMinutes(span.event_end) - originalStart;
		const newStart = originalStart + deltaMinutes;

		return {
			top: `${((newStart - startOffset) / totalMinutes) * 100}%`,
			height: `${(duration / totalMinutes) * 100}%`
		};
	}, [context?.activeId, context?.transformY, context?.activeSpan, context?.overDateKey, timeIncrements, totalMinutes, startOffset, showGhost]);

	return (
		<div
			ref={mergedRef}
			className={cn(
				"relative min-w-25 flex-1 touch-none border-r last:border-r-0",
				isDayDisabled && "bg-background-surface/30",
				context?.activeId && "z-10" // Ensure z-index when dragging
			)}
			onPointerDown={handlePointerDown}
		>
			{isDayDisabled && <div className="bg-background-surface/60 bg-striped pointer-events-none absolute inset-0 z-20" />}

			{disabledEvents.map((disabled, i) => {
				const startMins = dateTimeToMinutes(disabled.event_start);
				const endMins = dateTimeToMinutes(disabled.event_end);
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
						"pointer-events-none absolute right-1 left-1 z-0 rounded-md border transition-all duration-100 ease-out",
						context?.isDropValid ? "bg-background-overlay/60 border-border" : "bg-danger/5 border-danger/30"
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
					useAmPm={useAmPm}
					timeIncrements={timeIncrements}
					containerRef={containerRef}
					isDragging={context?.activeId === event.event_id}
					isLocked={isDayDisabled}
					slotClassName="bg-notice-light text-notice-dark/80 border-notice"
					column={event.column}
					totalColumns={event.totalColumns}
				/>
			))}

			{placeholderEvent?.event_start && placeholderEvent?.event_end && (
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
					className="bg-primary/30 border-primary pointer-events-none absolute right-0 left-0 z-20 mx-1 rounded border"
					style={{
						top: `${((Math.min(creationStart, currentMouseY) - startOffset) / totalMinutes) * 100}%`,
						height: `${(Math.abs(currentMouseY - creationStart) / totalMinutes) * 100}%`
					}}
				/>
			)}
		</div>
	);
}

function PlaceholderEvent({
	event,
	displayStartTime,
	displayEndTime,
	useAmPm,
	onConfirm,
	onUpdate,
	onDismiss
}: {
	event: DraftPlannerEvent;
	displayStartTime: number;
	displayEndTime: number;
	useAmPm: boolean;
	onConfirm?: (title: string, description: null | Record<string, any>) => void;
	onUpdate?: (start: string, end: string) => void;
	onDismiss?: () => void;
}) {
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState<Record<string, any> | null>(null);
	const [open, setOpen] = useState(true);
	const inputRef = useRef<HTMLInputElement>(null);
	const ignoreDismissRef = useRef(true);

	const startMinutes = dateTimeToMinutes(event.event_start!);
	const endMinutes = dateTimeToMinutes(event.event_end!);
	const totalMinutes = (displayEndTime - displayStartTime) * 60;
	const startOffset = displayStartTime * 60;
	const durationMinutes = endMinutes - startMinutes;

	const style: React.CSSProperties = {
		top: `${((startMinutes - startOffset) / totalMinutes) * 100}%`,
		height: `${(durationMinutes / totalMinutes) * 100}%`
	};

	const handleKeyDown = (e: React.KeyboardEvent) => {
		if (e.key === "Enter") {
			e.preventDefault();
			onConfirm?.(title, description);
		}
	};

	useEffect(() => {
		const frame = requestAnimationFrame(() => {
			inputRef.current?.focus();
		});

		// Ignore the dismiss that the pointer-up ending the creation drag would
		// otherwise trigger right after the popover opens.
		const timer = setTimeout(() => {
			ignoreDismissRef.current = false;
		}, 150);

		return () => {
			cancelAnimationFrame(frame);
			clearTimeout(timer);
		};
	}, []);

	return (
		<div style={style} className="pointer-events-none absolute right-0 left-0 z-30 mx-1">
			<Popover
				open={open}
				modal={false}
				onOpenChange={(nextOpen) => {
					if (!nextOpen && !ignoreDismissRef.current) {
						setOpen(false);
						onDismiss?.();
					}
				}}
			>
				<PopoverTrigger className="pointer-events-auto h-full w-full" render={<div />}>
					<div className="border-primary/50 bg-primary/10 h-full overflow-hidden rounded-md border border-dashed p-3 text-xs backdrop-blur-xs">
						<div className="flex h-full flex-col">
							<p className="text-primary font-semibold">{formatDisplayTime(dateTimeToTime(event.event_start!), useAmPm)}</p>
							<p className="text-primary/60 mt-auto font-semibold">{formatDisplayTime(dateTimeToTime(event.event_end!), useAmPm)}</p>
						</div>
					</div>
				</PopoverTrigger>

				<PopoverContent side="inline-end" sideOffset={8} align="start" className="w-100">
					<Input ref={inputRef} placeholder="Event title" value={title} onChange={(e) => setTitle((e.target as HTMLInputElement).value)} onKeyDown={handleKeyDown} />

					<div className="grid grid-cols-[2fr_1fr] gap-2">
						<DatePicker
							mode="single"
							className="w-full min-w-0"
							buttonClassName="w-full min-w-0"
							buttonSize="sm"
							defaultValue={parseISO(event.event_start!)}
							onSelect={(date) => {
								if (date) {
									const startTime = parseISO(event.event_start!);
									const newStart = setMinutes(setHours(date, startTime.getHours()), startTime.getMinutes());
									onUpdate?.(newStart.toISOString(), event.event_end!);
								}
							}}
						/>
						<Select
							value={dateTimeToTime(event.event_start!)}
							onValueChange={(value) => {
								const mins = timeToMinutes(value);
								const newStart = setMinutes(setHours(parseISO(event.event_start!), Math.floor(mins / 60)), mins % 60);
								onUpdate?.(newStart.toISOString(), event.event_end!);
							}}
						>
							<SelectTrigger className="w-full min-w-0" size="sm">
								{dateTimeToTime(event.event_start!)}
							</SelectTrigger>
							<SelectContent>
								{timeOptions.map((time) => (
									<SelectItem key={time} value={time}>
										{time}
									</SelectItem>
								))}
							</SelectContent>
						</Select>

						<DatePicker
							mode="single"
							buttonSize="sm"
							className="w-full min-w-0"
							buttonClassName="w-full min-w-0"
							defaultValue={parseISO(event.event_end!)}
							onSelect={(date) => {
								if (date) {
									const endTime = parseISO(event.event_end!);
									const newEnd = setMinutes(setHours(date, endTime.getHours()), endTime.getMinutes());
									onUpdate?.(event.event_start!, newEnd.toISOString());
								}
							}}
						/>
						<Select
							value={dateTimeToTime(event.event_end!)}
							onValueChange={(value) => {
								const mins = timeToMinutes(value);
								const newEnd = setMinutes(setHours(parseISO(event.event_end!), Math.floor(mins / 60)), mins % 60);
								onUpdate?.(event.event_start!, newEnd.toISOString());
							}}
						>
							<SelectTrigger className="w-full min-w-0" size="sm">
								{dateTimeToTime(event.event_end!)}
							</SelectTrigger>
							<SelectContent>
								{timeOptions.map((time) => (
									<SelectItem key={time} value={time}>
										{time}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<Editor
						placeholder="tasks:description-placeholder"
						tools={["history", "blockTypes", "styles"]}
						excludeBlockTypes={["h1", "h2", "h3"]}
						inputClassName="bg-background-surface/50"
						onChange={(v) => setDescription(v)}
					/>

					<div className="flex justify-end gap-2">
						<Button variant="outline" size="sm" onClick={() => onDismiss?.()}>
							Cancel
						</Button>
						<Button size="sm" onClick={() => onConfirm?.(title, description)}>
							Save
						</Button>
					</div>
				</PopoverContent>
			</Popover>
		</div>
	);
}
