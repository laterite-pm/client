// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { clsx, type ClassValue } from "clsx";
import { useEffect, useState } from "react";
import { IconName, iconNames } from "lucide-react/dynamic";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

export function maxLength(text: string | undefined, maxLength = 100): string {
	if (!text) return "";

	if (text.length > maxLength) {
		return text.substring(0, maxLength) + "...";
	}
	return text;
}

/**
 * Creates initials from a display name.
 * - Takes the first letter of the first name and the first letter of the last name
 * - If only one name is provided, takes the first letter of that name
 * - If more than two names are provided, still takes only the first and last names
 * - Converts the initials to uppercase
 *
 * @param displayName - The full display name
 * @returns The initials as uppercase letters
 */
export function initials(name: string | undefined | null): string {
	if (!name) return "";

	const nameParts = name.split(" ").filter((part) => part.length > 0);

	if (nameParts.length === 0) return "";
	if (nameParts.length === 1) {
		return nameParts[0].charAt(0).toUpperCase();
	} else {
		const firstInitial = nameParts[0].charAt(0);
		const lastInitial = nameParts[nameParts.length - 1].charAt(0);

		return (firstInitial + lastInitial).toUpperCase();
	}
}

export function iconExists(icon: IconName | undefined): boolean {
	if (typeof icon === "undefined") return false;
	return iconNames.includes(icon as (typeof iconNames)[number]);
}

/**
 * A hook that debounces a value by delaying updates until after a specified delay
 * @param value The value to debounce
 * @param delay The delay in milliseconds (default: 500ms)
 * @returns The debounced value
 */
export function useDebounce<T>(value: T, delay = 500): T {
	const [debouncedValue, setDebouncedValue] = useState<T>(value);

	useEffect(() => {
		// Set a timeout to update the debounced value after the delay
		const timer = setTimeout(() => {
			setDebouncedValue(value);
		}, delay);

		// Clear the timeout if the value changes before the delay has passed
		return () => {
			clearTimeout(timer);
		};
	}, [value, delay]);

	return debouncedValue;
}

/**
 * Converts an HTML string to plain text by stripping all HTML tags.
 *
 * This function creates a temporary DOM element, sets its innerHTML to the
 * provided HTML string, and then extracts the text content. This approach
 * ensures that HTML entities are properly decoded and that all tags are
 * removed, leaving only the plain text.
 *
 * @param html - The HTML string to convert to plain text.
 * @returns The plain text content with all HTML tags removed.
 *
 * @example
 * const html = "<p>Hello <strong>world</strong>!</p>";
 * const text = htmlToPlainText(html); // "Hello world!"
 */
export function stripHTMLTags(html: string | undefined): string {
	const tempDiv = document.createElement("div");
	tempDiv.innerHTML = html ?? "";
	return tempDiv.textContent || tempDiv.innerText || "";
}

/**
 * Simulates a right-click (context menu) event at the center of the element
 * that triggered the given MouseEvent.
 *
 * @param event - The MouseEvent from the button's onClick handler.
 *
 * @example
 * <button onClick={simulateRightClickOnRef}>Open Menu</button>
 */
export function simulateRightClick(event: React.MouseEvent<HTMLElement>) {
	const target = event.currentTarget as HTMLElement;
	if (!target) return;

	const rect = target.getBoundingClientRect();
	const contextMenuEvent = new MouseEvent("contextmenu", {
		bubbles: true,
		cancelable: true,
		view: window,
		clientX: rect.left + rect.width / 2,
		clientY: rect.top + rect.height / 2
	});
	target.dispatchEvent(contextMenuEvent);
}

/**
 * Focuses the given HTMLElement and selects all its contents.
 * Useful for contenteditable elements or when you want to programmatically
 * select all text inside an element.
 *
 * @param el - The HTMLElement to focus and select contents of.
 *
 * @example
 * const ref = useRef<HTMLDivElement>(null);
 * // ...
 * focusAndSelectElement(ref.current);
 */
export function focusAndSelectElement(el: HTMLElement | null) {
	if (!el) return;

	el.focus();

	// Select the text/content inside the element
	const range = document.createRange();
	range.selectNodeContents(el);
	const sel = window.getSelection();
	sel?.removeAllRanges();
	sel?.addRange(range);
}
