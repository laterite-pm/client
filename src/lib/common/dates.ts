// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { addDays, format, differenceInCalendarDays, parseISO, startOfDay } from "date-fns";

export interface FormatDateOptions {
	year?: boolean;
	hour?: boolean;
	minute?: boolean;
	second?: boolean;
	useAmPm?: boolean;
	/** Starts a single day with its weekday name, as in "Thursday, October 15". */
	weekday?: boolean;
	/** BCP 47 language tag, such as "en" or "nl-NL". It picks the month names and the order of day and month. */
	language?: string;
	/** Shifts both ends by this many days before formatting. Negative values move them back. */
	addDays?: number;
}

/**
 * Formats a timestamp, or the range between two, in the viewer's time zone and in the
 * language's own date order: "October 15, 2026" in English, "15 oktober 2026" in Dutch.
 * A range only repeats what differs between its ends, as in "October 15 – 18, 2026".
 *
 * @param start - ISO timestamp, or the start of the range.
 * @param end - ISO timestamp the range ends at. Left out, `start` is formatted on its own.
 * @param options - Which parts to include. Time parts are off by default.
 */
export function formatDate(start: string, end?: string | null, options: FormatDateOptions = {}): string {
	const { year = true, hour = false, minute = false, second = false, useAmPm = false, weekday = false, language = "en", addDays: days = 0 } = options;
	const startDate = addDays(parseISO(start), days);
	const endDate = end ? addDays(parseISO(end), days) : undefined;

	const formatter = new Intl.DateTimeFormat(language, {
		month: "long",
		day: "numeric",
		year: year ? "numeric" : undefined,
		// The weekday only helps when the whole range falls on one day.
		weekday: weekday && (!endDate || formatDateKey(startDate) === formatDateKey(endDate)) ? "long" : undefined,
		hour: hour ? "numeric" : undefined,
		minute: minute ? "2-digit" : undefined,
		second: second ? "2-digit" : undefined,
		hourCycle: hour ? (useAmPm ? "h12" : "h23") : undefined
	});

	return endDate ? formatter.formatRange(startDate, endDate) : formatter.format(startDate);
}

/**
 * Converts a `HH:mm` time string into total minutes.
 *
 * @param time - Time string in 24-hour `HH:mm` format.
 * @returns Minutes since midnight.
 */
export const timeToMinutes = (time: string) => {
	const [h, m] = time.split(":").map(Number);
	return h * 60 + m;
};

/**
 * Converts total minutes since midnight into a `HH:mm` string.
 *
 * @param minutes - Minutes since midnight.
 * @returns Time string in 24-hour `HH:mm` format.
 */
export const minutesToTime = (minutes: number) => {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
};

/**
 * Formats a `HH:mm` time string for display.
 *
 * @param time - Time string in 24-hour `HH:mm` format.
 * @param useAmPm - Whether to convert the time to 12-hour AM/PM format.
 * @returns Either the original `HH:mm` string or a formatted 12-hour time.
 */
export const formatDisplayTime = (time: string, useAmPm: boolean) => {
	if (!useAmPm) return time;
	const [h, m] = time.split(":").map(Number);
	const ampm = h >= 12 ? "PM" : "AM";
	const h12 = h % 12 || 12;
	return `${h12}:${m.toString().padStart(2, "0")} ${ampm}`;
};

/**
 * Converts a local ISO date-time string into minutes since midnight.
 *
 * @param value - Local ISO date-time string.
 * @returns Minutes since midnight for the local date.
 */
export const dateTimeToMinutes = (value: string) => {
	const date = parseISO(value);
	return date.getHours() * 60 + date.getMinutes();
};

/**
 * Converts the end of a time span into minutes since midnight of the day it starts on.
 *
 * @param start - Local ISO date-time string the span starts at.
 * @param end - Local ISO date-time string the span ends at.
 * @returns Minutes since midnight, or 24:00 when the span runs into a later day.
 */
export const dateTimeToEndMinutes = (start: string, end: string) => (formatDateKey(start) === formatDateKey(end) ? dateTimeToMinutes(end) : 24 * 60);

/**
 * Replaces the time portion of a date with minutes since midnight.
 *
 * @param value - Date or local ISO date-time string used as the day source.
 * @param minutes - Minutes since midnight.
 * @returns ISO date-time string.
 */
export const withDateTimeMinutes = (value: Date | string, minutes: number) => {
	const date = typeof value === "string" ? parseISO(value) : new Date(value);
	const next = new Date(date);
	const hours = Math.floor(minutes / 60);
	const mins = minutes % 60;

	next.setHours(hours, mins, 0, 0);

	return next.toISOString();
};

/**
 * Formats a date or local ISO date-time string as a local date key.
 *
 * @param value - Date value to format.
 * @returns Date string in `yyyy-MM-dd` format.
 */
export const formatDateKey = (value: Date | string) => {
	const date = typeof value === "string" ? parseISO(value) : value;
	return format(date, "yyyy-MM-dd");
};

/**
 * Extracts the `HH:mm` portion from a local ISO date-time string.
 *
 * @param value - Local ISO date-time string.
 * @returns Time string in 24-hour `HH:mm` format.
 */
export const dateTimeToTime = (value: string) => format(parseISO(value), "HH:mm");

export const determineDueDateColor = (start?: string | null, end?: string | null) => {
	const NEAR_DUE_DAYS = 3;
	if (!start) return undefined;
	const today = startOfDay(new Date());
	const startDate = startOfDay(parseISO(start));

	if (end) {
		const endDate = startOfDay(parseISO(end));
		if (today > endDate) return "text-danger";
		if (today >= startDate) return "text-warning";
		return undefined;
	}

	if (startDate < today) return "text-danger";
	if (differenceInCalendarDays(startDate, today) <= NEAR_DUE_DAYS) return "text-warning";

	return undefined;
};
