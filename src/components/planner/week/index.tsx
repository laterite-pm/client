// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import React, { createContext, useEffect } from "react";
import { PointerActivationConstraints } from "@dnd-kit/dom";
import { DragDropProvider, DragOverlay, PointerSensor } from "@dnd-kit/react";
import { addDays, addWeeks, startOfWeek } from "date-fns";
import DayColumn from "@/components/planner/week/column";
import { TimeSpanCard } from "@/components/planner/week/time-span";
import { dateTimeToMinutes, formatDateKey, formatDisplayTime } from "@/lib/common/dates";
import { cn } from "@/lib/common/utils";
import PlannerWeekHeadings from "./headings";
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
	value?: DraftPlannerEvent[];
	onValueChange?: (newValue: DraftPlannerEvent[], oldValue: DraftPlannerEvent[], revert: () => void) => void;
	disabled?: TimeSpan[];
	days?: number[];
	showAllDays?: boolean;
	timeIncrements?: number;
	startTime?: number;
	endTime?: number;
	useAmPm?: boolean;
	usePlaceholder?: boolean;
	startDate?: Date;
	onStartDateChange?: (date: Date) => void;
	className?: string;
}

const sensors = [
	PointerSensor.configure({
		activationConstraints: [new PointerActivationConstraints.Distance({ value: 8 })]
	})
];

// The calendar always renders the full day; startTime/endTime only control the
// initially visible (zoomed) part of it.
const fullDayStartTime = 0;
const fullDayEndTime = 24;
const fullDayMinutes = (fullDayEndTime - fullDayStartTime) * 60;

export function PlannerWeek({
	value = [],
	onValueChange,
	disabled = [],
	days = [1, 2, 3, 4, 5],
	showAllDays = true,
	timeIncrements = 30,
	startTime = 7,
	endTime = 19,
	useAmPm = false,
	usePlaceholder = true,
	startDate,
	onStartDateChange,
	className
}: PlannerWeekProps) {
	const [weekStart, setWeekStart] = React.useState(() => startOfWeek(startDate ?? new Date(), { weekStartsOn: 1 }));

	const { internalValue, eventPlaceholder, updateEvent, handleCreate, handlePlaceholderConfirm, handlePlaceholderUpdate, handlePlaceholderDismiss } = useEventMutations({
		value,
		onValueChange,
		usePlaceholder
	});

	useEffect(() => {
		if (startDate) {
			setWeekStart(startOfWeek(startDate, { weekStartsOn: 1 }));
		}
	}, [startDate]);

	const mainContainerRef = React.useRef<HTMLDivElement>(null);
	const pendingZoomScrollRef = React.useRef<{ minutesAtPointer: number; pointerY: number } | null>(null);
	const shouldScrollToStartRef = React.useRef(true);
	const selectedTimeSpanMinutes = Math.min(fullDayMinutes, Math.max(timeIncrements, (endTime - startTime) * 60));
	const [visibleMinutes, setVisibleMinutes] = React.useState(selectedTimeSpanMinutes);
	const dayContentHeight = `${(fullDayMinutes / visibleMinutes) * 100}%`;

	useEffect(() => {
		shouldScrollToStartRef.current = true;
		setVisibleMinutes(selectedTimeSpanMinutes);
	}, [selectedTimeSpanMinutes, startTime]);

	// Scroll so that startTime is at the top whenever the selected time span resets.
	useEffect(() => {
		if (!shouldScrollToStartRef.current || visibleMinutes !== selectedTimeSpanMinutes) {
			return;
		}

		const container = mainContainerRef.current;
		if (!container) {
			return;
		}

		container.scrollTop = (((startTime - fullDayStartTime) * 60) / fullDayMinutes) * container.scrollHeight;
		shouldScrollToStartRef.current = false;
	}, [selectedTimeSpanMinutes, startTime, visibleMinutes]);

	// Ctrl+scroll zooms the calendar around the pointer position.
	useEffect(() => {
		const container = mainContainerRef.current;
		if (!container) {
			return;
		}

		const handleWheel = (event: WheelEvent) => {
			if (!event.ctrlKey) {
				return;
			}

			event.preventDefault();

			const rect = container.getBoundingClientRect();
			const pointerY = event.clientY - rect.top;
			const minutesAtPointer = ((container.scrollTop + pointerY) / container.scrollHeight) * fullDayMinutes + fullDayStartTime * 60;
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

				pendingZoomScrollRef.current = { minutesAtPointer, pointerY };
				return nextVisibleMinutes;
			});
		};

		container.addEventListener("wheel", handleWheel, { passive: false });

		return () => {
			container.removeEventListener("wheel", handleWheel);
		};
	}, [timeIncrements]);

	// After a zoom re-renders the calendar, restore the scroll position so the
	// time under the pointer stays under the pointer.
	useEffect(() => {
		const pendingZoomScroll = pendingZoomScrollRef.current;
		const container = mainContainerRef.current;

		if (!pendingZoomScroll || !container) {
			return;
		}

		container.scrollTop = ((pendingZoomScroll.minutesAtPointer - fullDayStartTime * 60) / fullDayMinutes) * container.scrollHeight - pendingZoomScroll.pointerY;
		pendingZoomScrollRef.current = null;
	}, [visibleMinutes]);

	const renderedDates = React.useMemo(() => {
		if (showAllDays) {
			return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
		}

		// days uses getDay() numbering (0 = Sunday); the week renders Monday-first.
		const mondayFirst = (weekDay: number) => (weekDay + 6) % 7;
		return [...days].sort((a, b) => mondayFirst(a) - mondayFirst(b)).map((weekDay) => addDays(weekStart, mondayFirst(weekDay)));
	}, [days, showAllDays, weekStart]);

	const { activeId, activeSpan, overDateKey, transformY, isDropValid, handleDragStart, handleDragMove, handleDragOver, handleDragEnd } = useDragHandlers({
		internalValue,
		disabled,
		days,
		timeIncrements,
		visibleMinutes,
		mainContainerRef,
		onMove: updateEvent
	});

	return (
		<DragDropProvider sensors={sensors} onDragStart={handleDragStart} onDragMove={handleDragMove} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
			<PlannerDragContext.Provider value={{ activeId, activeSpan, overDateKey, transformY, isDropValid }}>
				<div suppressHydrationWarning className={cn("bg-background flex h-full w-full touch-none flex-col overflow-hidden select-none", className)}>
					<PlannerWeekHeadings
						weekStart={weekStart}
						renderedDates={renderedDates}
						days={days}
						onToday={() => {
							const next = startOfWeek(new Date(), { weekStartsOn: 1 });
							setWeekStart(next);
							onStartDateChange?.(next);
						}}
						onPreviousWeek={() =>
							setWeekStart((current) => {
								const next = addWeeks(current, -1);
								onStartDateChange?.(next);
								return next;
							})
						}
						onNextWeek={() =>
							setWeekStart((current) => {
								const next = addWeeks(current, 1);
								onStartDateChange?.(next);
								return next;
							})
						}
					/>

					<div className="relative flex flex-1 overflow-y-auto" ref={mainContainerRef}>
						<div className="relative flex min-h-full w-full flex-1" style={{ height: dayContentHeight }}>
							<div className="bg-background-surface flex w-16 shrink-0 flex-col border-r">
								{Array.from({ length: fullDayEndTime - fullDayStartTime }).map((_, index) => {
									const hour = fullDayStartTime + index;

									return (
										<div key={hour} className="border-muted-foreground/20 relative flex flex-1 items-center justify-start border-b border-dashed pl-3">
											<span className="text-muted-foreground text-xs">{formatDisplayTime(`${hour}:00`, useAmPm)}</span>
										</div>
									);
								})}
							</div>

							<div className="relative flex flex-1">
								<div className="pointer-events-none absolute inset-0 flex flex-col">
									{Array.from({ length: fullDayEndTime - fullDayStartTime }).map((_, index) => (
										<div key={index} className="border-foreground/10 dark:border-muted/60 relative w-full flex-1 border-b border-dashed" />
									))}
								</div>

								{renderedDates.map((date) => {
									const dateKey = formatDateKey(date);

									return (
										<DayColumn
											key={dateKey}
											dateKey={dateKey}
											displayStartTime={fullDayStartTime}
											displayEndTime={fullDayEndTime}
											timeIncrements={timeIncrements}
											events={internalValue.filter((event) => formatDateKey(event.event_start) === dateKey)}
											disabledEvents={disabled.filter((event) => formatDateKey(event.event_start) === dateKey)}
											onCreate={handleCreate}
											onResize={updateEvent}
											useAmPm={useAmPm}
											isDayDisabled={!days.includes(date.getDay())}
											placeholderEvent={eventPlaceholder && formatDateKey(eventPlaceholder.event_start!) === dateKey ? eventPlaceholder : null}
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
							if (!source) {
								return null;
							}

							const event = internalValue.find((item) => item.event_id === source.id);
							if (!event) {
								return null;
							}

							const durationMinutes = dateTimeToMinutes(event.event_end) - dateTimeToMinutes(event.event_start);

							return (
								<div className="relative h-full w-full cursor-grabbing backdrop-blur">
									<div
										className={cn(
											"absolute right-0 left-0 h-full w-full overflow-hidden rounded-md border p-3 text-xs shadow-lg",
											isDropValid ? "border-border bg-background-overlay/40" : "border-danger/50 bg-danger/20"
										)}
									>
										<TimeSpanCard event={event} useAmPm={useAmPm} duration={durationMinutes / 60} />
									</div>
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
