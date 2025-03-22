// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

interface DotPatternBackgroundProps {
	className?: string;
}

export default function DotPatternBackground({ className = "" }: DotPatternBackgroundProps) {
	return (
		<div className="fixed -z-1 flex h-full w-full flex-col gap-4">
			<div className={`bg-background h-full rounded-lg bg-[radial-gradient(var(--color-background-surface)_1.5px,transparent_0)] bg-size-[10px_10px] ${className}`} />
		</div>
	);
}
