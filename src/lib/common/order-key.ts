// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

const DIGITS = "0123456789abcdefghijklmnopqrstuvwxyz";

/**
 * Generates a key that sorts lexicographically strictly between a and b.
 * Pass undefined for an open end (moving to the start or end of the list).
 *
 * Keys use the 0-9a-z alphabet and, per fractional-indexing convention,
 * never end in the smallest digit ("0") so a key can always be generated
 * before an existing one.
 */
export function orderKeyBetween(a: string | undefined, b: string | undefined): string {
	const lower = a ?? "";
	const upper = b ?? "";

	let result = "";

	for (let i = 0; ; i++) {
		// Exhausted bounds are padded with virtual digits just outside the
		// alphabet so the midpoint keeps moving inward.
		const lowerDigit = i < lower.length ? DIGITS.indexOf(lower[i]) : 0;
		const upperDigit = i < upper.length ? DIGITS.indexOf(upper[i]) : DIGITS.length;
		const mid = Math.floor((lowerDigit + upperDigit) / 2);

		if (mid > lowerDigit) return result + DIGITS[mid];

		result += DIGITS[lowerDigit];
	}
}
