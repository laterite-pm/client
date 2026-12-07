// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as ProgressPrimitive from "@radix-ui/react-progress";

import { cn } from "@/lib/common/utils";

interface ProgressProps extends ProgressPrimitive.ProgressProps {
	label?: string;
}

function Progress({ className, label, value, ...props }: ProgressProps) {
	return (
		<div className={cn(className)}>
			{typeof label !== "undefined" && (
				<div className="flex align-center justify-between">
					<p className="text-xs mb-1">{label}</p>
					<p className="text-xs mb-1">{Math.round(100 - (100 - (value || 0)))}%</p>
				</div>
			)}
			<ProgressPrimitive.Root data-slot="progress" className={cn("bg-primary/20 relative h-2 w-full overflow-hidden rounded-full")} {...props}>
				<ProgressPrimitive.Indicator
					data-slot="progress-indicator"
					className="bg-primary h-full w-full flex-1 transition-all"
					style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
				/>
			</ProgressPrimitive.Root>
		</div>
	);
}

export { Progress };
