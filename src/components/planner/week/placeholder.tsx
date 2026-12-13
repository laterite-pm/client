// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { dateTimeToEndMinutes, dateTimeToMinutes, formatDate, formatDisplayTime, minutesToTime, timeToMinutes, withDateTimeMinutes } from "@/lib/common/dates";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import Editor from "@/components/editor";
import { DraftPlannerEvent } from ".";

const dayMinutes = 24 * 60;
const timeOptionStep = 30;

interface PlaceholderEventProps {
	event: DraftPlannerEvent;
	displayStartTime: number;
	displayEndTime: number;
	useAmPm: boolean;
	onConfirm?: (title: string, description: null | Record<string, any>, color: string) => void;
	onUpdate?: (start: string, end: string) => void;
	onDismiss?: () => void;
}

/** Shows the time slot of an event that is being created, with a popover to name it and adjust its times. */
export default function PlaceholderEvent({ event, displayStartTime, displayEndTime, useAmPm, onConfirm, onUpdate, onDismiss }: PlaceholderEventProps) {
	const { t, i18n } = useTranslation("planner");
	const [title, setTitle] = useState("");
	const [description, setDescription] = useState<Record<string, any> | null>(null);
	// "", so a new event has no color until one is picked.
	const [color, setColor] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);
	const ignoreDismissRef = useRef(true);

	const startMinutes = dateTimeToMinutes(event.event_start);
	const endMinutes = dateTimeToEndMinutes(event.event_start, event.event_end);
	const totalMinutes = (displayEndTime - displayStartTime) * 60;

	// 24:00 is shown as 00:00.
	const displayTime = (minutes: number) => formatDisplayTime(minutesToTime(minutes % dayMinutes), useAmPm);

	const startOptions = Array.from({ length: dayMinutes / timeOptionStep }, (_, index) => index * timeOptionStep);
	const endOptions = Array.from({ length: dayMinutes / timeOptionStep }, (_, index) => (index + 1) * timeOptionStep).filter((minutes) => minutes > startMinutes);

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
		<div
			style={{
				top: `${((startMinutes - displayStartTime * 60) / totalMinutes) * 100}%`,
				height: `${((endMinutes - startMinutes) / totalMinutes) * 100}%`
			}}
			className="pointer-events-none absolute right-1 left-1 z-30"
		>
			<Popover
				open
				modal={false}
				onOpenChange={(nextOpen) => {
					if (!nextOpen && !ignoreDismissRef.current) {
						onDismiss?.();
					}
				}}
			>
				<PopoverTrigger nativeButton={false} className="pointer-events-auto h-full w-full" render={<div />}>
					<div className="border-primary bg-primary/10 text-primary h-full overflow-hidden rounded-lg border border-dashed px-2 py-1 text-xs font-medium tabular-nums">
						{displayTime(startMinutes)} – {displayTime(endMinutes)}
					</div>
				</PopoverTrigger>

				<PopoverContent side="inline-end" sideOffset={8} align="start" className="w-100 max-w-[calc(100vw-1rem)] gap-3 p-3">
					<div className="flex flex-col gap-1">
						<p className="text-foreground-muted text-xs">{formatDate(event.event_start, undefined, { weekday: true, year: false, language: i18n.language })}</p>
						<Input
							ref={inputRef}
							placeholder={t("event-name-placeholder")}
							aria-label={t("event-name")}
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									onConfirm?.(title, description, color);
								}
							}}
						/>
					</div>

					<div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
						<Select
							value={minutesToTime(startMinutes)}
							onValueChange={(value) => {
								if (!value) return;
								const newStart = timeToMinutes(value);
								const newEnd = Math.min(newStart + (endMinutes - startMinutes), dayMinutes);
								onUpdate?.(withDateTimeMinutes(event.event_start, newStart), withDateTimeMinutes(event.event_start, newEnd));
							}}
						>
							<SelectTrigger className="w-full min-w-0" size="sm" aria-label={t("start-time")}>
								{displayTime(startMinutes)}
							</SelectTrigger>
							<SelectContent>
								{startOptions.map((minutes) => (
									<SelectItem key={minutes} value={minutesToTime(minutes)}>
										{displayTime(minutes)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>

						<span className="text-foreground-muted">–</span>

						<Select
							value={minutesToTime(endMinutes)}
							onValueChange={(value) => {
								if (!value) return;
								onUpdate?.(event.event_start, withDateTimeMinutes(event.event_start, timeToMinutes(value)));
							}}
						>
							<SelectTrigger className="w-full min-w-0" size="sm" aria-label={t("end-time")}>
								{displayTime(endMinutes)}
							</SelectTrigger>
							<SelectContent>
								{endOptions.map((minutes) => (
									<SelectItem key={minutes} value={minutesToTime(minutes)}>
										{displayTime(minutes)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>

					<div className="flex flex-col gap-1.5">
						<span className="text-foreground-muted text-xs">{t("color")}</span>
						<ColorPicker none value={color} onChange={setColor} />
					</div>

					<Editor
						placeholder="tasks:description-placeholder"
						tools={["history", "blockTypes", "styles"]}
						excludeBlockTypes={["h1", "h2", "h3"]}
						inputClassName="bg-background-surface/50"
						onChange={(v) => setDescription(v)}
					/>

					<div className="flex justify-end gap-2">
						<Button type="button" variant="outline" size="sm" onClick={() => onDismiss?.()}>
							{t("common:cancel")}
						</Button>
						<Button type="button" size="sm" disabled={title.trim() === ""} onClick={() => onConfirm?.(title, description, color)}>
							{t("common:save")}
						</Button>
					</div>
				</PopoverContent>
			</Popover>
		</div>
	);
}
