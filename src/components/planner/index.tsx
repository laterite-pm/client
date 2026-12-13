// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { addDays, startOfWeek } from "date-fns";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { DraftPlannerEvent, PlannerWeek } from "@/components/planner/week";
import type { PlannerEvent } from "@/lib/common/server/entity-types";

const PAGE_SIZE = 50;
const allDays = [0, 1, 2, 3, 4, 5, 6];
const noEvents: DraftPlannerEvent[] = [];

/** Shows the planner of the signed-in user, a week at a time, and saves the changes made to it. */
export default function Planner() {
	const auth = useAuth();
	const { t } = useTranslation("planner");
	const queryClient = useQueryClient();
	const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
	const queryKey = ["planner", "events", auth.activeSession?.user_id, weekStart.toISOString()];

	const eventsQuery = useQuery<DraftPlannerEvent[]>({
		queryKey,
		queryFn: async () => {
			const events: PlannerEvent[] = [];

			while (true) {
				const page =
					(await fetch<PlannerEvent, [], { columns: string[]; from: string; to: string; limit: number; offset: number }>(
						{
							method: "POST",
							url: "/planner/events/query",
							body: {
								columns: ["event_id", "event_name", "event_start", "event_end", "event_description", "event_disallow_overlap"],
								from: weekStart.toISOString(),
								to: addDays(weekStart, 7).toISOString(),
								limit: PAGE_SIZE,
								offset: events.length
							}
						},
						auth
					)) ?? [];

				events.push(...page);
				if (page.length < PAGE_SIZE) return events;
			}
		}
	});

	// The change is shown right away and taken back when the server refuses it.
	const handleValueChange = async (newValue: DraftPlannerEvent[], oldValue: DraftPlannerEvent[]) => {
		queryClient.setQueryData(queryKey, newValue);

		for (const event of newValue) {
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
							associated_id: [auth.activeSession?.user_id],
							association_type: "user"
						}
					},
					auth
				);

				r.match(
					(response) => {
						// The event was shown under a temporary id; later changes need the one the server gave it.
						const createdId = response.data?.[0]?.event_id;
						queryClient.setQueryData<DraftPlannerEvent[]>(queryKey, (events) =>
							events?.map((e) => (e.event_id === event.event_id && createdId ? { ...e, event_id: createdId } : e))
						);
					},
					(err) => {
						console.error(err);
						queryClient.setQueryData(queryKey, oldValue);
						toast.error(t("create-error-toast"));
					}
				);
				continue;
			}

			const changes: Partial<PlannerEvent> = {};
			if (event.event_name !== original.event_name) changes.event_name = event.event_name;
			if (event.event_start !== original.event_start) changes.event_start = event.event_start;
			if (event.event_end !== original.event_end) changes.event_end = event.event_end;

			if (Object.keys(changes).length === 0) continue;

			const r = await sendServerRequest<PlannerEvent, [], Partial<PlannerEvent>>({ url: `/planner/events/${event.event_id}/update`, method: "PUT", body: changes }, auth);
			r.match(
				() => {},
				(err) => {
					console.error(err);
					queryClient.setQueryData(queryKey, oldValue);
					toast.error(t("error-toast"));
				}
			);
		}
	};

	return (
		<PlannerWeek
			startDate={weekStart}
			onStartDateChange={setWeekStart}
			value={eventsQuery.data ?? noEvents}
			onValueChange={handleValueChange}
			loading={eventsQuery.isFetching}
			days={allDays}
			canRename
		/>
	);
}
