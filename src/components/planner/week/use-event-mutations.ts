// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState, useEffect, useRef } from "react";
import { withDateTimeMinutes } from "@/lib/common/dates";
import { DraftPlannerEvent } from ".";

interface UseEventMutationsProps {
	value: DraftPlannerEvent[];
	onValueChange?: (newValue: DraftPlannerEvent[], oldValue: DraftPlannerEvent[], revert: () => void) => void;
	usePlaceholder: boolean;
}

export function useEventMutations({ value, onValueChange, usePlaceholder }: UseEventMutationsProps) {
	const [internalValue, setInternalValue] = useState<DraftPlannerEvent[]>(value);
	const [eventPlaceholder, setEventPlaceholder] = useState<DraftPlannerEvent | null>(null);

	// While a resize gesture is in progress this holds the value from before it
	// started, so the change reported on completion compares against that state.
	const preResizeValueRef = useRef<DraftPlannerEvent[] | null>(null);

	useEffect(() => {
		setInternalValue(value);
	}, [value]);

	const updateValue = (newValue: DraftPlannerEvent[], oldValue: DraftPlannerEvent[]) => {
		onValueChange?.(newValue, oldValue, () => setInternalValue(oldValue));
		setInternalValue(newValue);
	};

	const updateEvent = (id: string, newStart: string, newEnd: string, isComplete = true) => {
		const newValue = internalValue.map((event) => (event.event_id === id ? { ...event, event_start: newStart, event_end: newEnd } : event));

		// Intermediate updates (while dragging a resize handle) only move the
		// event visually; onValueChange fires once when the gesture completes.
		if (!isComplete) {
			preResizeValueRef.current ??= internalValue;
			setInternalValue(newValue);
			return;
		}

		const oldValue = preResizeValueRef.current ?? internalValue;
		preResizeValueRef.current = null;
		updateValue(newValue, oldValue);
	};

	const handleCreate = (dateKey: string, startMinutes: number, endMinutes: number) => {
		if (usePlaceholder) {
			setEventPlaceholder({
				event_id: "placeholder",
				event_name: "",
				event_start: withDateTimeMinutes(dateKey, startMinutes),
				event_end: withDateTimeMinutes(dateKey, endMinutes)
			});
			return;
		}

		const newEvent: DraftPlannerEvent = {
			event_id: crypto.randomUUID(),
			event_name: "",
			event_start: withDateTimeMinutes(dateKey, startMinutes),
			event_end: withDateTimeMinutes(dateKey, endMinutes),
			event_created: new Date().toISOString()
		};

		updateValue([...internalValue, newEvent], internalValue);
	};

	const handlePlaceholderConfirm = (title: string, description: Record<string, any> | null) => {
		if (!eventPlaceholder?.event_start || !eventPlaceholder?.event_end) return;
		if (!title.trim()) {
			setEventPlaceholder(null);
			return;
		}

		const newEvent: DraftPlannerEvent = {
			event_id: crypto.randomUUID(),
			event_name: title.trim(),
			event_description: description,
			event_start: eventPlaceholder.event_start,
			event_end: eventPlaceholder.event_end,
			event_created: new Date().toISOString()
		};

		updateValue([...internalValue, newEvent], internalValue);
		setEventPlaceholder(null);
	};

	const handlePlaceholderUpdate = (start: string, end: string) => {
		setEventPlaceholder((prev) => (prev ? { ...prev, event_start: start, event_end: end } : null));
	};

	const handlePlaceholderDismiss = () => {
		setEventPlaceholder(null);
	};

	return {
		internalValue,
		eventPlaceholder,
		updateEvent,
		handleCreate,
		handlePlaceholderConfirm,
		handlePlaceholderUpdate,
		handlePlaceholderDismiss
	};
}
