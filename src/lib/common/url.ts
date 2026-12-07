// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Removes a leading slash from a string.
 *
 * @param input - The string to process.
 * @returns The string without a leading slash.
 *
 * @example
 * ```typescript
 * console.log(trimLeadingSlash("/hello")); // Output: "hello"
 * console.log(trimLeadingSlash("hello"));  // Output: "hello"
 * console.log(trimLeadingSlash("/"));      // Output: ""
 * console.log(trimLeadingSlash(""));       // Output: ""
 * ```
 */
export function trimLeadingSlash(input: string): string {
	if (input.startsWith("/")) {
		return input.substring(1);
		// Or: return input.slice(1);
	} else {
		return input;
	}
}

const SUPPORTED_URL_PROTOCOLS = new Set([
	'http:',
	'https:',
	'mailto:',
	'sms:',
	'tel:',
]);

export function sanitizeUrl(url: string): string {
	try {
		const parsedUrl = new URL(url);
		if (!SUPPORTED_URL_PROTOCOLS.has(parsedUrl.protocol)) {
			return 'about:blank';
		}
	} catch {
		return url;
	}
	return url;
}
