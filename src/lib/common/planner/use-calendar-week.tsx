// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import React from "react";
import { dateTimeToMinutes } from "@/lib/common/dates";
import { DraftPlannerEvent, TimeSpan } from "@/components/planner/week";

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

	const totalMinutes = (displayEndTime - displayStartTime) * 60;
	const startOffset = displayStartTime * 60;
	const maxSelectableMinutes = displayEndTime * 60;

	// Combine events and disabled regions for constraints
	// Sort all items by start time to determine safe zones
	const sortedConstraints = React.useMemo(() => {
		return [...events, ...disabledEvents].sort((a, b) => dateTimeToMinutes(a.event_start) - dateTimeToMinutes(b.event_start));
	}, [events, disabledEvents]);

	const getMinutesFromY = (y: number) => {
		if (!containerRef.current) return 0;
		const rect = containerRef.current.getBoundingClientRect();
		const relativeY = y - rect.top;
		const percentage = Math.max(0, Math.min(1, relativeY / rect.height));
		const minutes = percentage * totalMinutes + startOffset;
		return Math.round(minutes / timeIncrements) * timeIncrements;
	};

	const handlePointerDown = (e: React.PointerEvent) => {
		if (isDayDisabled) return; // No interaction if day is fully disabled
		if (e.target !== e.currentTarget) return; // Only trigger on empty space

		const startMins = getMinutesFromY(e.clientY);
		if (startMins < startOffset || startMins >= maxSelectableMinutes) return;

		// Check strict overlap at start point (cannot start creation inside an event that doesn't allow overlap)
		const isOverlapping = sortedConstraints.some((ev) => {
			if (ev.event_disallow_overlap) return false;

			const start = dateTimeToMinutes(ev.event_start);
			const end = dateTimeToMinutes(ev.event_end);

			return startMins >= start && startMins < end;
		});
		if (isOverlapping) return;

		e.preventDefault();

		containerRef.current?.setPointerCapture(e.pointerId);

		const nonOverlapEvents = sortedConstraints.filter((ev) => ev.event_disallow_overlap);
		const prevEvent = nonOverlapEvents.filter((ev) => dateTimeToMinutes(ev.event_end) <= startMins).pop();
		const nextEvent = nonOverlapEvents.find((ev) => dateTimeToMinutes(ev.event_start) >= startMins);
		const minStartMins = prevEvent ? Math.max(dateTimeToMinutes(prevEvent.event_end), startOffset) : startOffset;
		const maxEndMins = nextEvent ? Math.min(dateTimeToMinutes(nextEvent.event_start), maxSelectableMinutes) : maxSelectableMinutes;

		setCreationStart(startMins);
		setCurrentMouseY(startMins);
		setIsCreating(true);

		const handlePointerMove = (ev: PointerEvent) => {
			const currentMins = getMinutesFromY(ev.clientY);
			const clampedMins = Math.max(minStartMins, Math.min(currentMins, maxEndMins));

			setCurrentMouseY(clampedMins);
		};

		const handlePointerUp = (ev: PointerEvent) => {
			const currentMins = getMinutesFromY(ev.clientY);

			let finalStart = Math.min(startMins, currentMins);
			let finalEnd = Math.max(startMins, currentMins);

			finalStart = Math.max(minStartMins, finalStart);
			finalEnd = Math.min(maxEndMins, finalEnd);

			if (finalEnd > finalStart) {
				onCreate(dateKey, finalStart, finalEnd);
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

	return {
		isCreating,
		creationStart,
		currentMouseY,
		totalMinutes,
		startOffset,
		handlePointerDown
	};
}
