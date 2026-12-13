// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import React from "react";
import { dateTimeToEndMinutes, dateTimeToMinutes } from "@/lib/common/dates";
import { DraftPlannerEvent, TimeSpan } from "@/components/planner/week";

// Length of the event a single click or tap creates.
const defaultEventMinutes = 60;

export default function useCalendarWeek({
	containerRef,
	timeIncrements,
	displayStartTime,
	displayEndTime,
	events,
	disabledEvents = [],
	onCreate,
	dateKey,
	isDayDisabled = false
}: {
	containerRef: React.RefObject<HTMLDivElement | null>;
	timeIncrements: number;
	displayStartTime: number;
	displayEndTime: number;
	events: DraftPlannerEvent[];
	disabledEvents?: TimeSpan[];
	onCreate: (dateKey: string, start: number, end: number) => void;
	dateKey: string;
	isDayDisabled?: boolean;
}) {
	const [isCreating, setIsCreating] = React.useState(false);
	const [creationStart, setCreationStart] = React.useState<number | null>(null);
	const [currentMouseY, setCurrentMouseY] = React.useState<number | null>(null);
	const lastPointerTypeRef = React.useRef("mouse");

	const totalMinutes = (displayEndTime - displayStartTime) * 60;
	const startOffset = displayStartTime * 60;
	const maxSelectableMinutes = displayEndTime * 60;

	// A new event cannot cover disabled time or an event that disallows overlap.
	const blockedSpans = [...disabledEvents, ...events.filter((event) => event.event_disallow_overlap)].map((span) => ({
		start: dateTimeToMinutes(span.event_start),
		end: dateTimeToEndMinutes(span.event_start, span.event_end)
	}));

	const getMinutesFromY = (y: number) => {
		if (!containerRef.current) return 0;
		const rect = containerRef.current.getBoundingClientRect();
		const percentage = Math.max(0, Math.min(1, (y - rect.top) / rect.height));
		return percentage * totalMinutes + startOffset;
	};

	const roundToIncrement = (minutes: number) => Math.round(minutes / timeIncrements) * timeIncrements;

	// The free time around a moment, or null when that moment is blocked.
	const getFreeRange = (minutes: number) => {
		if (blockedSpans.some((span) => minutes >= span.start && minutes < span.end)) return null;

		return {
			min: Math.max(startOffset, ...blockedSpans.filter((span) => span.end <= minutes).map((span) => span.end)),
			max: Math.min(maxSelectableMinutes, ...blockedSpans.filter((span) => span.start > minutes).map((span) => span.start))
		};
	};

	// Creates an event of the default length in the time slot that was clicked.
	const createAtSlot = (y: number) => {
		const freeRange = getFreeRange(getMinutesFromY(y));
		if (!freeRange) return;

		const start = Math.max(freeRange.min, Math.floor(getMinutesFromY(y) / timeIncrements) * timeIncrements);
		const end = Math.min(start + defaultEventMinutes, freeRange.max);
		if (end > start) {
			onCreate(dateKey, start, end);
		}
	};

	const handlePointerDown = (e: React.PointerEvent) => {
		lastPointerTypeRef.current = e.pointerType;

		// Dragging on a touch screen scrolls the calendar; a tap creates the event in handleClick.
		if (e.pointerType === "touch") return;
		if (e.button !== 0) return;
		if (isDayDisabled) return;
		if (e.target !== e.currentTarget) return; // Only trigger on empty space

		const startY = e.clientY;
		const freeRange = getFreeRange(getMinutesFromY(startY));
		if (!freeRange) return;

		const startMins = Math.max(freeRange.min, Math.min(roundToIncrement(getMinutesFromY(startY)), freeRange.max));

		e.preventDefault();

		containerRef.current?.setPointerCapture(e.pointerId);

		setCreationStart(startMins);
		setCurrentMouseY(startMins);
		setIsCreating(true);

		const handlePointerMove = (ev: PointerEvent) => {
			const currentMins = roundToIncrement(getMinutesFromY(ev.clientY));
			setCurrentMouseY(Math.max(freeRange.min, Math.min(currentMins, freeRange.max)));
		};

		const handlePointerUp = (ev: PointerEvent) => {
			const currentMins = roundToIncrement(getMinutesFromY(ev.clientY));
			const finalStart = Math.max(freeRange.min, Math.min(startMins, currentMins));
			const finalEnd = Math.min(freeRange.max, Math.max(startMins, currentMins));

			if (finalEnd > finalStart) {
				onCreate(dateKey, finalStart, finalEnd);
			} else {
				createAtSlot(startY);
			}

			setIsCreating(false);
			setCreationStart(null);
			setCurrentMouseY(null);

			containerRef.current?.releasePointerCapture(ev.pointerId);

			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("pointerup", handlePointerUp);
		};

		window.addEventListener("pointermove", handlePointerMove);
		window.addEventListener("pointerup", handlePointerUp);
	};

	const handleClick = (e: React.MouseEvent) => {
		if (lastPointerTypeRef.current !== "touch") return;
		if (isDayDisabled) return;
		if (e.target !== e.currentTarget) return;

		createAtSlot(e.clientY);
	};

	return {
		isCreating,
		creationStart,
		currentMouseY,
		totalMinutes,
		startOffset,
		handlePointerDown,
		handleClick
	};
}
