// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

/**
 * Recursively compares two objects of the same shape
 * and returns a new object containing only the keys
 * where values differ between them.
 *
 * @template T - The object type being compared.
 * @param objA - The baseline object.
 * @param objB - The object to compare against objA.
 * @returns A new object that includes only properties whose values differ.
 *
 * @example
 * const objA = { name: "John", age: 30, address: { city: "Paris" } };
 * const objB = { name: "John", age: 31, address: { city: "Berlin" } };
 *
 * const diff = extractObjectDiff(objA, objB);
 * // Result: { age: 31, address: { city: "Berlin" } }
 */
export function extractObjectDiff<T extends Record<string, any>>(
	objA: T,
	objB: T
): Partial<T> {
	const changed: Partial<T> = {};

	for (const key in objB) {
		if (!Object.prototype.hasOwnProperty.call(objB, key)) continue;

		const valueA = objA[key];
		const valueB = objB[key];

		if (
			typeof valueA === "object" &&
			valueA !== null &&
			typeof valueB === "object" &&
			valueB !== null
		) {
			const diff = extractObjectDiff(valueA, valueB);
			if (Object.keys(diff).length > 0) {
				changed[key] = diff as any;
			}
		} else if (valueA !== valueB) {
			changed[key] = valueB;
		}
	}

	return changed;
}
