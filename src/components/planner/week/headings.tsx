// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslation } from "react-i18next";
import { formatDateKey } from "@/lib/common/dates";
import { cn } from "@/lib/common/utils";

interface PlannerWeekHeadingsProps {
	renderedDates: Date[];
	days: number[];
	today: Date;
	minWidth: string;
}

/** Renders the row of day names above the day columns. */
export default function PlannerWeekHeadings({ renderedDates, days, today, minWidth }: PlannerWeekHeadingsProps) {
	const { i18n } = useTranslation();

	return (
		<div className="bg-background-surface sticky top-0 z-30 flex h-14 border-b" style={{ minWidth }}>
			<div className="bg-background-surface sticky left-0 z-10 w-14 shrink-0 border-r" />

			{renderedDates.map((date) => {
				const isToday = formatDateKey(date) === formatDateKey(today);

				return (
					<div
						key={formatDateKey(date)}
						className={cn("flex min-w-25 flex-1 items-center justify-center gap-2 border-r last:border-r-0", !days.includes(date.getDay()) && "text-foreground-muted")}
					>
						<span className={cn("text-xs font-medium tracking-wide uppercase", isToday ? "text-primary" : "text-foreground-muted")}>
							{new Intl.DateTimeFormat(i18n.language, { weekday: "short" }).format(date)}
						</span>
						<span className={cn("flex size-8 items-center justify-center rounded-full text-base font-semibold", isToday && "bg-primary text-primary-foreground")}>
							{date.getDate()}
						</span>
					</div>
				);
			})}
		</div>
	);
}
