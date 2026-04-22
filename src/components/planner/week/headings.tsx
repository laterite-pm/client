// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { format } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/common/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface PlannerWeekHeadingsProps {
	weekStart: Date;
	days: number[];
	renderedDates: Date[];
	onPreviousWeek: () => void;
	onNextWeek: () => void;
	onToday: () => void;
}

export default function PlannerWeekHeadings({ weekStart, renderedDates, days, onPreviousWeek, onNextWeek, onToday }: PlannerWeekHeadingsProps) {
	return (
		<div className="bg-background-surface border-b">
			<div className="flex items-center justify-between gap-3 border-b px-3 py-2">
				<div className="flex items-center gap-2">
					<p className="font-medium">
						<span className="font-black">{format(weekStart, "LLLL")}</span> {format(weekStart, "yyy")}
					</p>
					<Badge variant="gray">Week {format(weekStart, "I")}</Badge>
				</div>

				<div className="flex items-center gap-2">
					<Button type="button" variant="elevated" className="h-8" onClick={onToday}>
						Today
					</Button>

					<div>
						<Button type="button" variant="elevated" size="sm" className="h-8 w-9 rounded-r-none" onClick={onPreviousWeek}>
							<ChevronLeft className="h-4 w-4" />
						</Button>
						<Button type="button" variant="elevated" size="icon" className="h-8 w-9 rounded-l-none border-l-0" onClick={onNextWeek}>
							<ChevronRight className="h-4 w-4" />
						</Button>
					</div>
				</div>
			</div>

			<div className="flex w-full">
				<div className="text-muted-foreground w-16 shrink-0 border-r p-2 text-xs font-medium" />

				<div className="flex flex-1">
					{renderedDates.map((date) => {
						const dayIndex = date.getDay();
						const isActive = days.includes(dayIndex);

						return (
							<div
								key={date.toISOString()}
								className={cn("flex-1 border-r px-2 py-3 text-center last:border-r-0", !isActive && "bg-background-surface/30 text-foreground-muted")}
							>
								<p className="text-sm font-medium">{format(date, "EEEE")}</p>
								<p className="text-muted-foreground text-xs">{format(date, "MMM d")}</p>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}
