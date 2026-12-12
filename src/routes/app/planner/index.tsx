// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { addDays, startOfWeek } from "date-fns";
import Page from "@/components/layout/page";
import Planner from "@/components/planner";
import { useCallback, useMemo, useState } from "react";

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { AuthContext, useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import type { PlannerEvent } from "@/lib/common/server/entity-types";
import type { DraftPlannerEvent } from "@/components/planner/week";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

const PAGE_SIZE = 50;

const eventsQueryOptions = (authContext: AuthContext, windowStart: string, windowEnd: string) => ({
	queryKey: ["events", authContext, windowStart, windowEnd],
	queryFn: async ({ pageParam }: { pageParam: number }) =>
		await fetch<PlannerEvent, [], { columns: string[]; from: string; to: string; limit: number; offset: number }>(
			{
				method: "POST",
				url: "/planner/events/query",
				body: {
					columns: ["event_id", "event_name", "event_start", "event_end", "event_description", "event_disallow_overlap"],
					from: windowStart,
					to: windowEnd,
					limit: PAGE_SIZE,
					offset: pageParam
				}
			},
			authContext
		),
	initialPageParam: 0,
	getNextPageParam: (lastPage: PlannerEvent[] | null, _allPages: (PlannerEvent[] | null)[], lastPageParam: number) => {
		if (!lastPage || lastPage.length < PAGE_SIZE) return undefined;
		return lastPageParam + PAGE_SIZE;
	}
});

export const Route = createFileRoute("/app/planner/")({
	component: RouteComponent
});

function RouteComponent() {
	const auth = useAuth();
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const [startDate, setStartDate] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
	const windowStart = useMemo(() => startDate.toISOString(), [startDate]);
	const windowEnd = useMemo(() => addDays(startDate, 7).toISOString(), [startDate]);
	const eventsQuery = useInfiniteQuery(eventsQueryOptions(auth, windowStart, windowEnd));
	const events = useMemo(() => eventsQuery.data?.pages.flatMap((page) => page ?? []) ?? [], [eventsQuery]);

	const handleValueChange = useCallback(
		async (newValue: DraftPlannerEvent[], oldValue: DraftPlannerEvent[], revert: () => void) => {
			for (const event of newValue) {
				if (!event.event_id) continue;

				const original = oldValue.find((e) => e.event_id === event.event_id);
				if (!original) {
					const r = await sendServerRequest<{ event_id: string }, [], Record<string, any>>(
						{
							url: "/planner/events/create",
							method: "POST",
							body: {
								event_name: event.event_name,
								event_start: event.event_start,
								event_end: event.event_end,
								event_description: event.event_description,
								event_all_day: event.event_all_day,
								event_disallow_overlap: event.event_disallow_overlap,
								resource_id: event.event_resource_id,
								resource_type: event.event_resource_type,
								associated_id: [auth.activeSession.user_id],
								association_type: "user"
							}
						},
						auth
					);

					r.match(
						() => {
							queryClient.invalidateQueries({ queryKey: ["events"] });
						},
						(err) => {
							console.error(err);
							revert();
							toast.error(t("planner:create-error-toast"));
						}
					);
					continue;
				}

				const changes: Partial<PlannerEvent> = {};
				if (event.event_start !== original.event_start) changes.event_start = event.event_start;
				if (event.event_end !== original.event_end) changes.event_end = event.event_end;

				if (Object.keys(changes).length === 0) continue;

				const r = await sendServerRequest<PlannerEvent, [], Partial<PlannerEvent>>({ url: `/planner/events/${event.event_id}/update`, method: "PUT", body: changes }, auth);
				r.match(
					() => {},
					(err) => {
						console.error(err);
						revert();
						toast.error(t("planner:error-toast"));
					}
				);
			}
		},
		[auth, queryClient, t]
	);

	return (
		<Page className="flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]" defaultPadding={false}>
			<Planner startDate={startDate} onStartDateChange={setStartDate} value={events} onValueChange={handleValueChange} />
		</Page>
	);
}
