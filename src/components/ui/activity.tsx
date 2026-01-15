// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { cn } from "@/lib/common/utils";

const Activity = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(({ className, ...props }, ref) => {
	return <div ref={ref} className={cn("relative flex flex-col", className)} {...props} />;
});
Activity.displayName = "Activity";

interface ActivityItemProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
	icon: React.ReactNode;
	title: React.ReactNode | string;
	timestamp?: string;
}

const ActivityItem = React.forwardRef<HTMLDivElement, ActivityItemProps>(({ className, icon, title, timestamp, ...props }, ref) => {
	return (
		<div ref={ref} className={cn("group flex items-stretch gap-3", className)} {...props}>
			<div className="flex flex-col items-center gap-1.5">
				<div className="bg-background-elevated text-muted-foreground flex size-6 shrink-0 items-center justify-center rounded-full border [&_svg]:size-3">{icon}</div>

				<div className="bg-border mb-1.5 w-px flex-1 rounded-full group-last:hidden" />
			</div>

			<div className="flex min-w-0 flex-1 flex-col gap-1 pb-6 group-last:pb-0">
				<div className="flex flex-col items-baseline justify-between">
					<p className="text-foreground text-sm leading-5">{title}</p>

					{timestamp && <span className="text-foreground-muted shrink-0 text-xs tabular-nums">{timestamp}</span>}
				</div>
			</div>
		</div>
	);
});
ActivityItem.displayName = "ActivityItem";

export { Activity, ActivityItem };
