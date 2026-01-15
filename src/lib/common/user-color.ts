// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

const COLORS = ["success", "primary", "danger", "info", "notice", "warning"] as const;
export type UserColor = (typeof COLORS)[number];

export function getUserColor(userId: string): UserColor {
	let hash = 5381;

	for (let i = 0; i < userId.length; i++) {
		hash = (hash * 33) ^ userId.charCodeAt(i);
	}

	hash = hash >>> 0; // Ensure non-negative 32-bit integer

	const index = hash % COLORS.length;

	return COLORS[index];
}
