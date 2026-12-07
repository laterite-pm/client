// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn } from "@/lib/common/utils";

/**
 * Shows the Laterite mark, a disk cut into three slabs, while something is loading. Its middle slab slides from side to
 * side with a ring pulsing outwards each time it lands, and an arc circles around the whole.
 */
export function Loader({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 32 32" role="status" aria-label="Loading" className={cn("loader fill-primary size-10", className)}>
			<circle className="loader-arc stroke-primary fill-none" cx="16" cy="16" r="14.6" />
			<circle className="loader-pulse stroke-primary fill-none" cx="16" cy="16" r="11.5" />
			{/* Drawn at full size and cut evenly; the stylesheet scales it down to leave room for the ring and the arc. */}
			<g className="loader-disk">
				<path className="loader-outer" d="M16 4.5A11.5 11.5 0 0 1 26.48 11.26H5.52A11.5 11.5 0 0 1 16 4.5Z" />
				<path className="loader-slab" d="M27.12 13.08A11.5 11.5 0 0 1 27.12 18.92H4.88A11.5 11.5 0 0 1 4.88 13.08Z" />
				<path className="loader-outer" d="M26.48 20.74A11.5 11.5 0 0 1 16 27.5A11.5 11.5 0 0 1 5.52 20.74Z" />
			</g>
		</svg>
	);
}
