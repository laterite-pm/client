// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { withDateTimeMinutes } from "@/lib/common/dates";
import { DraftPlannerEvent } from ".";

interface UseEventMutationsProps {
	value: DraftPlannerEvent[];
	onValueChange?: (newValue: DraftPlannerEvent[], oldValue: DraftPlannerEvent[]) => void;
	usePlaceholder: boolean;
}

export function useEventMutations({ value, onValueChange, usePlaceholder }: UseEventMutationsProps) {
	const [eventPlaceholder, setEventPlaceholder] = useState<DraftPlannerEvent | null>(null);

	// While a resize handle is being dragged the event only moves visually;
	// onValueChange fires once when the gesture completes.
	const [resizePreview, setResizePreview] = useState<{ id: string; event_start: string; event_end: string } | null>(null);

	const events = resizePreview
		? value.map((event) => (event.event_id === resizePreview.id ? { ...event, event_start: resizePreview.event_start, event_end: resizePreview.event_end } : event))
		: value;

	const updateEvent = (id: string, newStart: string, newEnd: string, isComplete = true) => {
		if (!isComplete) {
			setResizePreview({ id, event_start: newStart, event_end: newEnd });
			return;
		}

		setResizePreview(null);
		onValueChange?.(
			value.map((event) => (event.event_id === id ? { ...event, event_start: newStart, event_end: newEnd } : event)),
			value
		);
	};

	const editEvent = (id: string, changes: { event_name?: string; event_color?: string }) => {
		onValueChange?.(
			value.map((event) => (event.event_id === id ? { ...event, ...changes } : event)),
			value
		);
	};

	const deleteEvent = (id: string) => {
		onValueChange?.(
			value.filter((event) => event.event_id !== id),
			value
		);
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

		onValueChange?.([...value, newEvent], value);
	};

	const handlePlaceholderConfirm = (title: string, description: Record<string, any> | null, color: string) => {
		if (!eventPlaceholder) return;
		if (!title.trim()) {
			setEventPlaceholder(null);
			return;
		}

		const newEvent: DraftPlannerEvent = {
			event_id: crypto.randomUUID(),
			event_name: title.trim(),
			event_description: description,
			event_color: color || undefined,
			event_start: eventPlaceholder.event_start,
			event_end: eventPlaceholder.event_end,
			event_created: new Date().toISOString()
		};

		onValueChange?.([...value, newEvent], value);
		setEventPlaceholder(null);
	};

	const handlePlaceholderUpdate = (start: string, end: string) => {
		setEventPlaceholder((prev) => (prev ? { ...prev, event_start: start, event_end: end } : null));
	};

	const handlePlaceholderDismiss = () => {
		setEventPlaceholder(null);
	};

	return {
		events,
		eventPlaceholder,
		updateEvent,
		editEvent,
		deleteEvent,
		handleCreate,
		handlePlaceholderConfirm,
		handlePlaceholderUpdate,
		handlePlaceholderDismiss
	};
}
