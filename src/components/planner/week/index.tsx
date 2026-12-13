// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import React, { createContext, useEffect, useLayoutEffect } from "react";
import { PointerActivationConstraints } from "@dnd-kit/dom";
import { DragDropProvider, DragOverlay, PointerSensor } from "@dnd-kit/react";
import { addDays, startOfWeek } from "date-fns";
import DayColumn from "@/components/planner/week/column";
import { TimeSpanCard } from "@/components/planner/week/time-span";
import { formatDateKey, formatDisplayTime } from "@/lib/common/dates";
import { cn } from "@/lib/common/utils";
import PlannerWeekHeadings from "./headings";
import PlannerWeekToolbar from "./toolbar";
import { PlannerEvent } from "@/lib/common/server/entity-types";
import { useDragHandlers } from "./use-drag-handlers";
import { useEventMutations } from "./use-event-mutations";

export interface TimeSpan {
	id: string;
	event_start: string;
	event_end: string;
	event_disallow_overlap?: boolean;
}

export type DraftPlannerEvent = Partial<PlannerEvent> & Pick<PlannerEvent, "event_name" | "event_start" | "event_end">;

export const PlannerDragContext = createContext<{
	activeId: string | null;
	activeSpan: DraftPlannerEvent | null;
	overDateKey: string | null;
	transformY: number;
	isDropValid: boolean;
} | null>(null);

export interface PlannerWeekProps {
	/** Events to show. The component is controlled: changes are only reported through `onValueChange`. */
	value: DraftPlannerEvent[];
	onValueChange?: (newValue: DraftPlannerEvent[], oldValue: DraftPlannerEvent[]) => void;
	disabled?: TimeSpan[];
	/** Days events can be planned on, in `getDay()` numbering (0 = Sunday). */
	days?: number[];
	/** Renders the whole week instead of only `days`. */
	showAllDays?: boolean;
	timeIncrements?: number;
	startTime?: number;
	endTime?: number;
	useAmPm?: boolean;
	/** Asks for a name and description before an event is created. */
	usePlaceholder?: boolean;
	/** What may be done to the events. */
	canCreateEvents?: boolean;
	canUpdateEvents?: boolean;
	canDeleteEvents?: boolean;
	/** Shown in the toolbar, before the week controls. */
	toolbarContent?: React.ReactNode;
	loading?: boolean;
	startDate?: Date;
	onStartDateChange?: (date: Date) => void;
	className?: string;
}

// A touch has to rest on an event before it drags, so swiping over events still scrolls the calendar.
const sensors = [
	PointerSensor.configure({
		activationConstraints: (event) =>
			event.pointerType === "touch" ? [new PointerActivationConstraints.Delay({ value: 250, tolerance: 5 })] : [new PointerActivationConstraints.Distance({ value: 8 })]
	})
];

const noDisabledTimeSpans: TimeSpan[] = [];
const workDays = [1, 2, 3, 4, 5];

// The calendar always renders the full day; startTime/endTime only control the
// initially visible (zoomed) part of it.
const fullDayMinutes = 24 * 60;

// Pixels kept above startTime, so the label sitting on its hour line is not cut off.
const hourLabelRoom = 12;

export function PlannerWeek({
	value,
	onValueChange,
	disabled = noDisabledTimeSpans,
	days = workDays,
	showAllDays = true,
	timeIncrements = 30,
	startTime = 7,
	endTime = 19,
	useAmPm = false,
	usePlaceholder = true,
	canCreateEvents = true,
	canUpdateEvents = true,
	canDeleteEvents = false,
	toolbarContent,
	loading = false,
	startDate,
	onStartDateChange,
	className
}: PlannerWeekProps) {
	const [weekStart, setWeekStart] = React.useState(() => startOfWeek(startDate ?? new Date(), { weekStartsOn: 1 }));
	const [now, setNow] = React.useState(() => new Date());

	const { events, eventPlaceholder, updateEvent, editEvent, deleteEvent, handleCreate, handlePlaceholderConfirm, handlePlaceholderUpdate, handlePlaceholderDismiss } =
		useEventMutations({
			value,
			onValueChange,
			usePlaceholder
		});

	useEffect(() => {
		if (startDate) {
			setWeekStart(startOfWeek(startDate, { weekStartsOn: 1 }));
		}
	}, [startDate]);

	useEffect(() => {
		const timer = setInterval(() => setNow(new Date()), 60 * 1000);
		return () => clearInterval(timer);
	}, []);

	const showWeekOf = (date: Date) => {
		const next = startOfWeek(date, { weekStartsOn: 1 });
		setWeekStart(next);
		onStartDateChange?.(next);
		handlePlaceholderDismiss();
	};

	const scrollContainerRef = React.useRef<HTMLDivElement>(null);
	const dayGridRef = React.useRef<HTMLDivElement>(null);
	// Set by a zoom, so the time under the pointer can be put back under the pointer once the calendar has re-rendered.
	const pendingZoomRef = React.useRef<{ minutesAtPointer: number; clientY: number } | null>(null);
	const selectedTimeSpanMinutes = Math.min(fullDayMinutes, Math.max(timeIncrements, (endTime - startTime) * 60));
	const [visibleMinutes, setVisibleMinutes] = React.useState(selectedTimeSpanMinutes);

	// Show the selected time span, starting at startTime, whenever it changes.
	useLayoutEffect(() => {
		setVisibleMinutes(selectedTimeSpanMinutes);
		pendingZoomRef.current = null;

		// offsetTop of the day grid is the height of the day headings above it.
		const container = scrollContainerRef.current;
		const dayGrid = dayGridRef.current;
		if (container && dayGrid) {
			container.scrollTop = ((startTime * 60) / selectedTimeSpanMinutes) * (container.clientHeight - dayGrid.offsetTop) - hourLabelRoom;
		}
	}, [selectedTimeSpanMinutes, startTime]);

	// Ctrl+scroll zooms the calendar around the pointer position.
	useEffect(() => {
		const container = scrollContainerRef.current;
		if (!container) {
			return;
		}

		const handleWheel = (event: WheelEvent) => {
			const dayGrid = dayGridRef.current;
			if (!event.ctrlKey || !dayGrid) {
				return;
			}

			event.preventDefault();

			const dayGridRect = dayGrid.getBoundingClientRect();
			const minutesAtPointer = ((event.clientY - dayGridRect.top) / dayGridRect.height) * fullDayMinutes;
			let wheelDeltaY = event.deltaY;
			if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
				wheelDeltaY *= 16;
			} else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
				wheelDeltaY *= container.clientHeight;
			}
			const zoomFactor = Math.exp(wheelDeltaY * 0.001);

			setVisibleMinutes((currentVisibleMinutes) => {
				const nextVisibleMinutes = Math.min(fullDayMinutes, Math.max(timeIncrements, currentVisibleMinutes * zoomFactor));
				if (nextVisibleMinutes === currentVisibleMinutes) {
					return currentVisibleMinutes;
				}

				pendingZoomRef.current = { minutesAtPointer, clientY: event.clientY };
				return nextVisibleMinutes;
			});
		};

		container.addEventListener("wheel", handleWheel, { passive: false });

		return () => {
			container.removeEventListener("wheel", handleWheel);
		};
	}, [timeIncrements]);

	useLayoutEffect(() => {
		const pendingZoom = pendingZoomRef.current;
		const container = scrollContainerRef.current;
		const dayGrid = dayGridRef.current;

		if (!pendingZoom || !container || !dayGrid) {
			return;
		}

		const dayGridRect = dayGrid.getBoundingClientRect();
		container.scrollTop += dayGridRect.top + (pendingZoom.minutesAtPointer / fullDayMinutes) * dayGridRect.height - pendingZoom.clientY;
		pendingZoomRef.current = null;
	}, [visibleMinutes]);

	const renderedDates = React.useMemo(() => {
		if (showAllDays) {
			return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
		}

		// days uses getDay() numbering (0 = Sunday); the week renders Monday-first.
		const mondayFirst = (weekDay: number) => (weekDay + 6) % 7;
		return [...days].sort((a, b) => mondayFirst(a) - mondayFirst(b)).map((weekDay) => addDays(weekStart, mondayFirst(weekDay)));
	}, [days, showAllDays, weekStart]);

	// A narrow screen scrolls sideways through the week; start at today.
	useLayoutEffect(() => {
		const container = scrollContainerRef.current;
		const hourLabels = dayGridRef.current?.firstElementChild;
		const todayIndex = renderedDates.findIndex((date) => formatDateKey(date) === formatDateKey(new Date()));

		if (container && hourLabels && todayIndex > 0) {
			container.scrollLeft = (todayIndex / renderedDates.length) * (container.scrollWidth - hourLabels.clientWidth);
		}
	}, []);

	const { activeId, activeSpan, overDateKey, transformY, isDropValid, handleDragStart, handleDragMove, handleDragOver, handleDragEnd } = useDragHandlers({
		events,
		disabled,
		days,
		timeIncrements,
		scrollContainerRef,
		dayGridRef,
		onMove: updateEvent
	});

	// Narrow screens scroll sideways instead of squeezing the day columns.
	const minWidth = `calc(3.5rem + ${renderedDates.length} * 6.25rem)`;
	const hours = Array.from({ length: 24 }, (_, hour) => hour);

	return (
		<DragDropProvider sensors={sensors} onDragStart={handleDragStart} onDragMove={handleDragMove} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
			<PlannerDragContext.Provider value={{ activeId, activeSpan, overDateKey, transformY, isDropValid }}>
				<div className={cn("bg-background flex h-full w-full flex-col overflow-hidden select-none", className)}>
					<PlannerWeekToolbar weekStart={weekStart} loading={loading} onDateChange={showWeekOf}>
						{toolbarContent}
					</PlannerWeekToolbar>

					<div className="relative flex-1 overflow-auto overscroll-contain" ref={scrollContainerRef}>
						<PlannerWeekHeadings renderedDates={renderedDates} days={days} today={now} minWidth={minWidth} />

						{/* The day headings are 3.5rem high; the rest of the visible height shows visibleMinutes. */}

						<div ref={dayGridRef} className="relative flex" style={{ minWidth, height: `calc((100% - 3.5rem) * ${fullDayMinutes / visibleMinutes})` }}>
							<div className="bg-background-surface sticky left-0 z-20 flex w-14 shrink-0 flex-col border-r">
								{hours.map((hour) => (
									<div key={hour} className="relative flex-1">
										{hour > 0 && (
											<span className="text-foreground-muted text-2xs absolute -top-2 right-2 leading-4 tabular-nums">
												{formatDisplayTime(`${hour}:00`, useAmPm)}
											</span>
										)}
									</div>
								))}
							</div>

							<div className="relative flex flex-1">
								<div className="pointer-events-none absolute inset-0 flex flex-col">
									{hours.map((hour) => (
										<div key={hour} className="border-border/60 w-full flex-1 border-b last:border-b-0" />
									))}
								</div>

								{renderedDates.map((date) => {
									const dateKey = formatDateKey(date);

									return (
										<DayColumn
											key={dateKey}
											dateKey={dateKey}
											displayStartTime={0}
											displayEndTime={24}
											timeIncrements={timeIncrements}
											events={events.filter((event) => formatDateKey(event.event_start) === dateKey)}
											disabledEvents={disabled.filter((event) => formatDateKey(event.event_start) === dateKey)}
											onCreate={handleCreate}
											onResize={updateEvent}
											canCreate={canCreateEvents}
											canUpdate={canUpdateEvents}
											canDelete={canDeleteEvents}
											onEdit={canUpdateEvents ? editEvent : undefined}
											onDelete={canDeleteEvents ? deleteEvent : undefined}
											useAmPm={useAmPm}
											isDayDisabled={!days.includes(date.getDay())}
											isWeekend={date.getDay() === 0 || date.getDay() === 6}
											nowMinutes={dateKey === formatDateKey(now) ? now.getHours() * 60 + now.getMinutes() : undefined}
											placeholderEvent={eventPlaceholder && formatDateKey(eventPlaceholder.event_start) === dateKey ? eventPlaceholder : null}
											onPlaceholderConfirm={handlePlaceholderConfirm}
											onPlaceholderUpdate={handlePlaceholderUpdate}
											onPlaceholderDismiss={handlePlaceholderDismiss}
										/>
									);
								})}
							</div>
						</div>
					</div>

					<DragOverlay dropAnimation={{ duration: 200, easing: "ease-out" }}>
						{(source) => {
							const event = events.find((item) => item.event_id === source?.id);
							if (!event) {
								return null;
							}

							return (
								<div className="h-full w-full cursor-grabbing rounded-lg shadow-lg">
									<TimeSpanCard event={event} useAmPm={useAmPm} isInvalid={!isDropValid} />
								</div>
							);
						}}
					</DragOverlay>
				</div>
			</PlannerDragContext.Provider>
		</DragDropProvider>
	);
}

export default PlannerWeek;
