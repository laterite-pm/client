// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { addDays, addWeeks, format } from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/datepicker";
import { Spinner } from "@/components/ui/spinner";

interface PlannerWeekToolbarProps {
	weekStart: Date;
	loading: boolean;
	/** Called with any date in the week to show. */
	onDateChange: (date: Date) => void;
	children?: React.ReactNode;
}

/** Renders the month and week being shown, with the controls to move to another week. */
export default function PlannerWeekToolbar({ weekStart, loading, onDateChange, children }: PlannerWeekToolbarProps) {
	const { t, i18n } = useTranslation("planner");

	return (
		<div className="bg-background-surface flex items-center justify-between gap-3 border-b px-3 py-2">
			<div className="flex min-w-0 items-center gap-2">
				<DatePicker defaultValue={weekStart} onSelect={(date) => date && onDateChange(date)}>
					<Button type="button" variant="ghost" className="min-w-0 px-2 text-base font-semibold first-letter:uppercase max-sm:text-sm" aria-label={t("pick-date")}>
						<span className="truncate">{new Intl.DateTimeFormat(i18n.language, { month: "long", year: "numeric" }).formatRange(weekStart, addDays(weekStart, 6))}</span>
						<ChevronDown className="text-foreground-muted" />
					</Button>
				</DatePicker>
				<Badge variant="gray" className="max-sm:hidden">
					{t("week", { week: format(weekStart, "I") })}
				</Badge>
				{loading && <Spinner className="text-foreground-muted" aria-label={t("common:loading")} />}
			</div>

			<div className="flex min-w-0 shrink-0 items-center gap-1">
				{children}
				<Button type="button" variant="surface" onClick={() => onDateChange(new Date())}>
					{t("today")}
				</Button>
				<Button type="button" variant="ghost-muted" size="icon" aria-label={t("previous-week")} onClick={() => onDateChange(addWeeks(weekStart, -1))}>
					<ChevronLeft />
				</Button>
				<Button type="button" variant="ghost-muted" size="icon" aria-label={t("next-week")} onClick={() => onDateChange(addWeeks(weekStart, 1))}>
					<ChevronRight />
				</Button>
			</div>
		</div>
	);
}
