// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useMemo, useRef, useState } from "react";
import type { Draggable, Droppable } from "@dnd-kit/dom";
import { parseISO } from "date-fns";
import { dateTimeToEndMinutes, dateTimeToMinutes, formatDateKey, withDateTimeMinutes } from "@/lib/common/dates";
import { DraftPlannerEvent, TimeSpan } from ".";

interface DragOperationEvent {
	operation: { source: Draggable | null; target: Droppable | null; transform: { x: number; y: number } };
}

interface UseDragHandlersProps {
	events: DraftPlannerEvent[];
	disabled: TimeSpan[];
	days: number[];
	timeIncrements: number;
	scrollContainerRef: React.RefObject<HTMLDivElement | null>;
	/** Element spanning the full day (00:00 to 24:00) of the rendered columns. */
	dayGridRef: React.RefObject<HTMLDivElement | null>;
	onMove: (id: string, newStart: string, newEnd: string) => void;
}

// Droppable columns are registered as "day-YYYY-MM-DD"; anything else is not a valid drop target.
function dateKeyFromDroppableId(id: string | number | undefined): string | null {
	if (id === undefined) return null;

	const dateKey = id.toString().replace("day-", "");
	return /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : null;
}

export function useDragHandlers({ events, disabled, days, timeIncrements, scrollContainerRef, dayGridRef, onMove }: UseDragHandlersProps) {
	const [activeId, setActiveId] = useState<string | null>(null);
	const [overDateKey, setOverDateKey] = useState<string | null>(null);
	const [transformY, setTransformY] = useState(0);
	const [isDropValid, setIsDropValid] = useState(true);
	const dragStartScrollTopRef = useRef(0);
	const latestDragTransformYRef = useRef(0);
	const latestTargetIdRef = useRef<string | number | undefined>(undefined);

	const activeSpan = useMemo(() => events.find((e) => e.event_id === activeId) || null, [activeId, events]);

	// The drag transform is relative to the viewport, so scrolling the calendar
	// during a drag has to be added to get the position within the calendar.
	const getCalendarTransformY = (dragTransformY: number) => {
		const container = scrollContainerRef.current;
		if (!container) {
			return dragTransformY;
		}

		return dragTransformY + container.scrollTop - dragStartScrollTopRef.current;
	};

	const validatePlacement = (
		event: DraftPlannerEvent,
		targetDateKey: string,
		deltaY: number,
		dayGridHeight: number
	): { isValid: boolean; newStart: number; duration: number } => {
		const pixelsPerMinute = dayGridHeight / (24 * 60);
		const deltaMinutes = Math.round(deltaY / pixelsPerMinute / timeIncrements) * timeIncrements;

		const originalStart = dateTimeToMinutes(event.event_start);
		const duration = dateTimeToEndMinutes(event.event_start, event.event_end) - originalStart;
		const newStart = originalStart + deltaMinutes;
		const newEnd = newStart + duration;

		if (newStart < 0 || newEnd > 24 * 60) {
			return { isValid: false, newStart, duration };
		}

		const targetWeekDay = parseISO(targetDateKey).getDay();
		if (!days.includes(targetWeekDay)) {
			return { isValid: false, newStart, duration };
		}

		const dayEvents = events.filter((e) => formatDateKey(e.event_start) === targetDateKey && e.event_id !== event.event_id);
		const hasEventOverlap = dayEvents.some((e) => {
			const eventStart = dateTimeToMinutes(e.event_start);
			const eventEnd = dateTimeToEndMinutes(e.event_start, e.event_end);
			const overlaps = newStart < eventEnd && newEnd > eventStart;
			return overlaps && (e.event_disallow_overlap || event.event_disallow_overlap);
		});

		if (hasEventOverlap) {
			return { isValid: false, newStart, duration };
		}

		const daySpans = disabled.filter((span) => formatDateKey(span.event_start) === targetDateKey);
		const hasDisabledOverlap = daySpans.some((span) => {
			const spanStart = dateTimeToMinutes(span.event_start);
			const spanEnd = dateTimeToEndMinutes(span.event_start, span.event_end);
			return newStart < spanEnd && newEnd > spanStart;
		});

		if (hasDisabledOverlap) {
			return { isValid: false, newStart, duration };
		}

		return { isValid: true, newStart, duration };
	};

	const checkValidity = (sourceId: string, targetId: string | number | undefined, currentTransformY: number) => {
		if (!dayGridRef.current) {
			setIsDropValid(false);
			return;
		}

		const event = events.find((item) => item.event_id === sourceId);
		const targetDateKey = dateKeyFromDroppableId(targetId);
		if (!event || !targetDateKey) {
			setIsDropValid(false);
			return;
		}

		const result = validatePlacement(event, targetDateKey, currentTransformY, dayGridRef.current.clientHeight);
		setIsDropValid(result.isValid);
	};

	// Scrolling the calendar while dragging moves the event relative to the
	// calendar even though the pointer is still, so revalidate on scroll.
	useEffect(() => {
		if (!activeId) {
			return;
		}

		const container = scrollContainerRef.current;
		if (!container) {
			return;
		}

		const handleScroll = () => {
			const currentTransformY = getCalendarTransformY(latestDragTransformYRef.current);
			setTransformY(currentTransformY);
			checkValidity(activeId, latestTargetIdRef.current, currentTransformY);
		};

		container.addEventListener("scroll", handleScroll, { passive: true });

		return () => {
			container.removeEventListener("scroll", handleScroll);
		};
	}, [activeId, scrollContainerRef]);

	const handleDragStart = (event: { operation: { source: Draggable | null } }) => {
		const sourceId = event.operation.source?.id as string | undefined;
		if (!sourceId) return;

		const span = events.find((item) => item.event_id === sourceId);
		if (!span) return;

		setActiveId(sourceId);
		dragStartScrollTopRef.current = scrollContainerRef.current?.scrollTop ?? 0;
		latestDragTransformYRef.current = 0;
		latestTargetIdRef.current = undefined;
		setTransformY(0);
		setOverDateKey(formatDateKey(span.event_start));
		setIsDropValid(true);
	};

	const handleDragMove = (event: DragOperationEvent) => {
		latestDragTransformYRef.current = event.operation.transform.y;
		latestTargetIdRef.current = event.operation.target?.id;

		const currentTransformY = getCalendarTransformY(event.operation.transform.y);
		setTransformY(currentTransformY);

		const sourceId = event.operation.source?.id as string | undefined;
		if (sourceId) {
			checkValidity(sourceId, latestTargetIdRef.current, currentTransformY);
		}
	};

	const handleDragOver = (event: DragOperationEvent) => {
		const dateKey = dateKeyFromDroppableId(event.operation.target?.id);
		if (dateKey) {
			setOverDateKey(dateKey);
		}

		handleDragMove(event);
	};

	const handleDragEnd = (event: DragOperationEvent & { canceled: boolean }) => {
		const { operation, canceled } = event;
		const currentTransformY = getCalendarTransformY(operation.transform.y);

		setActiveId(null);
		setOverDateKey(null);
		setTransformY(0);
		setIsDropValid(true);
		latestDragTransformYRef.current = 0;
		latestTargetIdRef.current = undefined;

		if (canceled) return;

		const span = events.find((item) => item.event_id === operation.source?.id);
		if (!span || !span.event_id || !dayGridRef.current) return;

		const targetDateKey = dateKeyFromDroppableId(operation.target?.id);
		if (!targetDateKey) return;

		const { isValid, newStart, duration } = validatePlacement(span, targetDateKey, currentTransformY, dayGridRef.current.clientHeight);
		if (!isValid) return;

		onMove(span.event_id, withDateTimeMinutes(targetDateKey, newStart), withDateTimeMinutes(targetDateKey, newStart + duration));
	};

	return {
		activeId,
		activeSpan,
		overDateKey,
		transformY,
		isDropValid,
		handleDragStart,
		handleDragMove,
		handleDragOver,
		handleDragEnd
	};
}
