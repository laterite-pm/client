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
import { SelectableUser } from "@/components/ui/user-select";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { mePermissionsQueryOptions, permissionMatch } from "@/lib/common/permission";
import type { PlannerEvent } from "@/lib/common/server/entity-types";

const PAGE_SIZE = 50;
const allDays = [0, 1, 2, 3, 4, 5, 6];
const noEvents: DraftPlannerEvent[] = [];
const noUsers: SelectableUser[] = [];

interface PlannerProps {
	/** Shows the planner of this project instead of a planner of a user. */
	projectId?: string;
}

/** Shows a planner a week at a time and saves the changes made to it. Without a project, the planner of the signed-in user is shown, or the one of a user who shared theirs. */
export default function Planner({ projectId }: PlannerProps) {
	const auth = useAuth();
	const { t } = useTranslation("planner");
	const queryClient = useQueryClient();
	const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
	// The user whose planner is shown instead of the one of the signed-in user.
	const [ownerId, setOwnerId] = useState<string>();
	const ownUserId = auth.activeSession?.user_id;
	const isOwnPlanner = !projectId && !ownerId;
	const associationType = projectId ? "project" : "user";
	const associatedId = projectId ?? ownerId ?? ownUserId;
	const queryKey = ["planner", "events", associatedId, weekStart.toISOString()];

	// The planner of the signed-in user takes no permission. Another one takes
	// them for the user or project it belongs to.
	const permissions = useQuery({ ...mePermissionsQueryOptions(associatedId, auth), enabled: !isOwnPlanner });
	const plannerPermissions = permissions.data?.data;
	const canCreate = isOwnPlanner || permissionMatch(plannerPermissions, "planner:create");
	const canUpdate = isOwnPlanner || permissionMatch(plannerPermissions, "planner:update");
	const canDelete = isOwnPlanner || permissionMatch(plannerPermissions, "planner:delete");

	const sharedPlannersQuery = useQuery({
		queryKey: ["planner", "shared", "read", ownUserId],
		queryFn: () => fetch<SelectableUser>({ method: "GET", url: "/planner/shared", params: { permission: "read" } }, auth),
		enabled: !projectId
	});
	const sharedPlanners = sharedPlannersQuery.data ?? noUsers;
	const owner = sharedPlanners.find((user) => user.user_id === ownerId);

	const eventsQuery = useQuery<DraftPlannerEvent[]>({
		queryKey,
		queryFn: async () => {
			const events: PlannerEvent[] = [];

			while (true) {
				const page =
					(await fetch<
						PlannerEvent,
						[],
						{ columns: string[]; association_type: string; associated_id?: string; from: string; to: string; limit: number; offset: number }
					>(
						{
							method: "POST",
							url: "/planner/events/query",
							body: {
								columns: ["event_id", "event_name", "event_start", "event_end", "event_description", "event_disallow_overlap", "event_color"],
								association_type: associationType,
								associated_id: associatedId,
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

		for (const event of oldValue) {
			if (newValue.some((e) => e.event_id === event.event_id)) continue;

			const r = await sendServerRequest({ url: `/planner/events/${event.event_id}`, method: "DELETE" }, auth);
			r.match(
				() => {},
				(err) => {
					console.error(err);
					queryClient.setQueryData(queryKey, oldValue);
					toast.error(t("delete-error-toast"));
				}
			);
		}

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
							event_color: event.event_color || undefined,
							associated_id: [associatedId],
							association_type: associationType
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
			if ((event.event_color ?? "") !== (original.event_color ?? "")) changes.event_color = event.event_color ?? "";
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
			canCreateEvents={canCreate}
			canUpdateEvents={canUpdate}
			canDeleteEvents={canDelete}
			toolbarContent={
				ownUserId &&
				sharedPlanners.length > 0 && (
					<Select value={ownerId ?? ownUserId} onValueChange={(value) => setOwnerId(value === ownUserId ? undefined : value)}>
						<SelectTrigger size="sm" className="max-w-48 min-w-0" aria-label={t("whose-planner")}>
							{owner ? `${owner.first_name} ${owner.last_name}` : t("my-planner")}
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={ownUserId}>{t("my-planner")}</SelectItem>
							{sharedPlanners.map((user) => (
								<SelectItem key={user.user_id} value={user.user_id}>
									{user.first_name} {user.last_name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)
			}
		/>
	);
}
