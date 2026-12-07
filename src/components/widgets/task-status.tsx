// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { useQuery } from "@tanstack/react-query";
import { addDays } from "date-fns";
import { useTranslation } from "react-i18next";
import { Activity, AlertCircle, CheckCircle2, ListChecks, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardDescription } from "@/components/ui/card";
import { LineChart } from "@/components/chart/line-chart";
import { cn } from "@/lib/common/utils";

export type TaskStats = {
	current: { day: string; value: number }[];
	previous: { day: string; value: number }[];
};

const metrics = {
	open: { icon: ListChecks, color: "primary", iconClass: "bg-primary/10 text-primary", lowerIsBetter: true },
	overdue: { icon: AlertCircle, color: "danger", iconClass: "bg-danger/10 text-danger", lowerIsBetter: true },
	completed: { icon: CheckCircle2, color: "success", iconClass: "bg-success/10 text-success", lowerIsBetter: false },
	activity: { icon: Activity, color: "info", iconClass: "bg-info/10 text-info", lowerIsBetter: false }
} as const;

type Metric = keyof typeof metrics;

/** Fetches the user's stats for `metric` and shows them in a {@link TaskStatusCard}. */
export function TaskStatusWidget({ metric }: { metric: Metric }) {
	const auth = useAuth();

	const { data: stats } = useQuery({
		queryKey: ["tasks", "stats", metric],
		queryFn: () => fetchSingle<TaskStats>({ method: "GET", url: "/tasks/stats", params: { metric, days: 14 } }, auth),
		staleTime: 60 * 1000
	});
	const { data: dueTasks } = useQuery({
		queryKey: ["tasks", "stats", "due"],
		queryFn: () => fetchSingle<{ due: number }>({ method: "GET", url: "/tasks/stats/due", params: { days: 7 } }, auth),
		staleTime: 60 * 1000,
		enabled: metric === "open"
	});

	return <TaskStatusCard metric={metric} stats={stats ?? undefined} due={dueTasks?.due} />;
}

interface TaskStatusCardProps {
	metric: Metric;
	/** 14 days of values, the last one today. Shows only the header while undefined. */
	stats?: TaskStats;
	/** Open tasks due this week, required to show the `open` metric. */
	due?: number;
}

export function TaskStatusCard({ metric, stats, due }: TaskStatusCardProps) {
	const { t } = useTranslation("dashboard");
	const { icon: Icon, color, iconClass, lowerIsBetter } = metrics[metric];

	const header = (
		<div className="flex items-center gap-2">
			<div className={cn("flex size-7 items-center justify-center rounded-md", iconClass)}>
				<Icon className="size-4" />
			</div>
			<CardDescription>{t(`stats.${metric}`)}</CardDescription>
		</div>
	);

	if (!stats || (metric === "open" && due === undefined)) {
		return <Card className="p-6">{header}</Card>;
	}

	const rangeStart = stats.current[7];
	const rangeEnd = stats.current[13];

	// Open and overdue are counts at a point in time, completed and activity add up over the week.
	let thisWeek = rangeEnd.value;
	let lastWeek = rangeStart.value;
	if (metric === "completed" || metric === "activity") {
		thisWeek = stats.current.slice(7).reduce((sum, p) => sum + p.value, 0);
		lastWeek = stats.current.slice(0, 7).reduce((sum, p) => sum + p.value, 0);
	}

	const difference = thisWeek - lastWeek;
	// A week with nothing to compare against counts as a full rise.
	const change = lastWeek === 0 ? (thisWeek === 0 ? 0 : 100) : Math.round((difference / lastWeek) * 100);
	const improved = lowerIsBetter ? change <= 0 : change >= 0;

	let subtext = t("stats.vs-last-week", { difference: `${difference >= 0 ? "+" : ""}${difference}` });
	if (metric === "open") subtext = t("stats.due-this-week", { count: due });
	if (metric === "activity") subtext = t(difference >= 0 ? "stats.interactions-more" : "stats.interactions-fewer", { count: Math.abs(difference) });

	return (
		<Card className="relative flex overflow-hidden">
			<div className="flex shrink-0 flex-col justify-between gap-6 p-6 pr-0">
				{header}

				<div>
					<div className="flex items-baseline gap-2">
						<p className="text-3xl font-semibold tracking-tight">{thisWeek}</p>

						{change !== 0 && (
							<span className={cn("flex items-center gap-0.5 text-xs font-medium", improved ? "text-success" : "text-danger")}>
								{change < 0 ? <TrendingDown className="size-3" /> : <TrendingUp className="size-3" />}
								{Math.abs(change)}%
							</span>
						)}
					</div>
					<p className="text-foreground-muted mt-1 text-xs">{subtext}</p>
				</div>
			</div>

			<div className="absolute right-0 bottom-0 left-30 flex min-w-0 flex-1 items-end mask-r-from-transparent mask-r-to-black">
				<LineChart
					data={stats.current.map((p) => ({ x: new Date(p.day).getTime(), y: p.value }))}
					compare={stats.previous.map((p, i) => ({ x: new Date(stats.current[i].day).getTime(), y: p.value }))}
					height={128}
					range={[new Date(rangeStart.day).getTime(), new Date(rangeEnd.day).getTime()]}
					color={color}
					forecast={
						metric === "open"
							? [
									{ x: addDays(new Date(rangeEnd.day), 1).getTime(), y: rangeEnd.value + 1 },
									{ x: addDays(new Date(rangeEnd.day), 2).getTime(), y: Math.max(rangeEnd.value - 1, 0) }
								]
							: undefined
					}
				/>
			</div>
		</Card>
	);
}
