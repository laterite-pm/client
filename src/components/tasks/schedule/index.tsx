// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { toast } from "sonner";
import { z } from "zod";
import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTrigger, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldError, FieldGroup } from "@/components/ui/field";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import PlannerWeek from "@/components/planner/week";
import Editor from "@/components/editor";
import { dateTimeToTime, formatDisplayTime } from "@/lib/common/dates";
import { format, parseISO } from "date-fns";
import { XIcon } from "lucide-react";
import { SelectableUser, UserSelect } from "@/components/ui/user-select";
import { fetch, sendServerRequest } from "@fetch";
import { useAuth } from "@auth";
import { useGlobalDialog } from "@/context/dialog";

interface ScheduleTaskModalProps {
	children?: React.ReactElement;
}

const scheduleSchema = z
	.object({
		include_self: z.boolean(),
		other_users: z.array(z.string().uuid("tasks:schedule.validation.invalid-user")),
		event_name: z
			.string({
				error: "tasks:schedule.validation.event-name-required"
			})
			.trim()
			.min(1, "tasks:schedule.validation.event-name-required"),
		event_description: z.string().optional(),
		events: z
			.array(
				z.object({
					event_id: z.string(),
					event_start: z.string().datetime(),
					event_end: z.string().datetime()
				})
			)
			.min(1, "tasks:schedule.validation.events-required")
	})
	.refine((data) => data.include_self || data.other_users.length > 0, {
		message: "tasks:schedule.validation.user-required",
		path: ["other_users"]
	});

export default function ScheduleTaskModal({ children }: ScheduleTaskModalProps) {
	const auth = useAuth();
	const { setTaskScheduleDialog, taskScheduleDialog, closeTaskScheduleDialog } = useGlobalDialog();
	const { t } = useTranslation("tasks");

	const currentUserId = auth.activeSession?.user_id;
	const canSearchAllPlanners = auth.hasPermission("planner:create") && auth.hasPermission("users:read");

	const { data: sharedPlanners } = useQuery({
		queryKey: ["planner", "shared", "create", currentUserId],
		queryFn: () => fetch<SelectableUser>({ method: "GET", url: "/planner/shared", params: { permission: "create" } }, auth),
		enabled: taskScheduleDialog.open && !canSearchAllPlanners
	});

	const otherPlanners = (sharedPlanners ?? []).filter((user) => user.user_id !== currentUserId);
	const canScheduleForOthers = canSearchAllPlanners || otherPlanners.length > 0;

	const defaultValues: z.infer<typeof scheduleSchema> = {
		include_self: true,
		other_users: [],
		event_name: "",
		event_description: undefined,
		events: []
	};

	const form = useForm({
		defaultValues,
		validators: {
			onSubmit: scheduleSchema
		},
		onSubmit: async ({ value }) => {
			const userIds = [
				...((!canScheduleForOthers || value.include_self) && currentUserId ? [currentUserId] : []),
				...(canScheduleForOthers ? value.other_users : [])
			];

			const r = await sendServerRequest(
				{
					url: `tasks/${taskScheduleDialog.taskId}/events/schedule`,
					method: "POST",
					body: {
						user: userIds,
						event_name: value.event_name,
						event_description: value.event_description,
						events: value.events.map((e) => ({
							start_time: e.event_start,
							end_time: e.event_end
						}))
					}
				},
				auth
			);

			r.match(
				(r) => {
					if (r.status === 204) {
						toast.success(t("schedule.created-toast"));
						closeDialog();
					}
				},
				(err) => {
					console.error(err);
					toast.error(t("schedule.error-toast"));
				}
			);
		}
	});

	const closeDialog = () => {
		form.reset();
		closeTaskScheduleDialog();
	};

	return (
		<Dialog
			open={taskScheduleDialog.open}
			onOpenChange={(open) => {
				if (!open) {
					closeDialog();
					return;
				}
				setTaskScheduleDialog((ts) => ({
					...ts,
					open
				}));
			}}
		>
			{children && <DialogTrigger render={children} />}
			<DialogContent className="sm:max-w-5xl">
				<form
					onSubmit={(e) => {
						e.preventDefault();
						form.handleSubmit();
					}}
				>
					<DialogHeader>
						<DialogTitle>{t("tasks:schedule.title")}</DialogTitle>
						<DialogDescription>{t("tasks:schedule.description")}</DialogDescription>
					</DialogHeader>

					<div className="grid grid-cols-5 gap-8">
						<FieldGroup className="col-span-2 py-4">
							{canScheduleForOthers && (
								<>
									<form.Field
										name="include_self"
										children={(field) => (
											<Field orientation="horizontal">
												<FieldContent>
													<FieldLabel htmlFor={field.name}>{t("tasks:schedule.schedule-for-self")}</FieldLabel>
													<FieldDescription>{t("tasks:schedule.schedule-for-self-description")}</FieldDescription>
												</FieldContent>
												<Switch id={field.name} checked={field.state.value} onCheckedChange={(checked) => field.handleChange(checked)} />
											</Field>
										)}
									/>

									<form.Field
										name="other_users"
										children={(field) => {
											const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;

											return (
												<Field data-invalid={isInvalid} className="w-full">
													<FieldLabel htmlFor={field.name}>{t("tasks:schedule.other-users")}</FieldLabel>
													<UserSelect
														multiple
														tooltipActive={false}
														users={canSearchAllPlanners ? undefined : otherPlanners}
														excludeIds={currentUserId ? [currentUserId] : undefined}
														onChange={(v) => field.handleChange(v)}
													/>
													{isInvalid && <FieldError errors={field.state.meta.errors} />}
												</Field>
											);
										}}
									/>
								</>
							)}

							<form.Field
								name="event_name"
								children={(field) => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;

									return (
										<Field data-invalid={isInvalid} className="w-full">
											<FieldLabel htmlFor={field.name}>{t("tasks:schedule.event-name")}</FieldLabel>
											<Input
												id={field.name}
												name={field.name}
												value={field.state.value}
												onBlur={field.handleBlur}
												onChange={(e) => field.handleChange(e.target.value)}
												placeholder={t("tasks:schedule.event-name-placeholder")}
												error={isInvalid}
											/>
											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									);
								}}
							/>

							<form.Field
								name="event_description"
								children={(field) => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;

									return (
										<Field data-invalid={isInvalid} className="w-full">
											<FieldLabel htmlFor={field.name}>{t("tasks:schedule.event-description")}</FieldLabel>

											<Editor
												id={field.name}
												name={field.name}
												placeholder={t("tasks:schedule.event-description-placeholder")}
												tools={["history", "blockTypes", "styles"]}
												excludeBlockTypes={["h1", "h2", "h3"]}
												inputClassName="bg-background-surface/50"
												onChange={(v) => field.handleChange(JSON.stringify(v))}
											/>

											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									);
								}}
							/>
						</FieldGroup>

						<FieldGroup className="col-span-3 py-4">
							<form.Field
								name="events"
								children={(field) => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
									const eventCount = field.state.value?.length ?? 0;

									return (
										<Field data-invalid={isInvalid} className="block space-y-2">
											<FieldLabel htmlFor={field.name}>{t("tasks:schedule.events")}</FieldLabel>
											<PlannerWeek
												usePlaceholder={false}
												onValueChange={(v) =>
													field.handleChange(
														v.filter((e) => e.event_id).map((e) => ({ event_id: e.event_id!, event_start: e.event_start, event_end: e.event_end }))
													)
												}
												value={field.state.value?.map((e) => ({ ...e, event_name: form.state.values.event_name ?? "" }))}
												className="h-100 max-h-120 min-h-50 flex-1 rounded-lg border"
												showAllDays={false}
											/>

											<div className="bg-background-surface border-border/70 flex flex-col gap-2 rounded-lg border px-3 py-2">
												<div className="flex items-center justify-between gap-3">
													<p className="text-sm font-medium">
														{eventCount === 0
															? t("tasks:schedule.no-events-planned")
															: eventCount === 1
																? t("tasks:schedule.one-event-planned")
																: t("tasks:schedule.events-planned", { count: eventCount })}
													</p>

													{eventCount > 0 && (
														<span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-medium">{eventCount}</span>
													)}
												</div>

												{eventCount > 0 && (
													<div className="flex flex-wrap gap-1.5">
														{field.state.value?.map((event) => (
															<span
																key={event.event_id}
																className="bg-background-elevated border-border/70 flex items-center gap-1 rounded-md border py-0.5 pr-0.5 pl-2 text-xs font-medium"
															>
																{format(parseISO(event.event_start), "MMM d")} · {formatDisplayTime(dateTimeToTime(event.event_start), false)} -{" "}
																{formatDisplayTime(dateTimeToTime(event.event_end), false)}
																<Button
																	variant="ghost"
																	size="icon"
																	className="h-5 w-5 opacity-60 hover:opacity-100"
																	type="button"
																	aria-label={t("tasks:schedule.remove-event")}
																	onClick={() => field.handleChange(field.state.value?.filter((item) => item.event_id !== event.event_id))}
																>
																	<XIcon className="h-3 w-3" />
																</Button>
															</span>
														))}
													</div>
												)}
											</div>

											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									);
								}}
							/>
						</FieldGroup>
					</div>

					<form.Subscribe
						selector={(state) => [state.canSubmit, state.isSubmitting]}
						children={([canSubmit, isSubmitting]) => (
							<DialogFooter>
								<Button variant="outline" type="button" onClick={closeDialog}>
									{t("common:cancel")}
								</Button>
								<Button type="submit" disabled={!canSubmit} loading={isSubmitting}>
									{t("tasks:schedule.create-project")}
								</Button>
							</DialogFooter>
						)}
					/>
				</form>
			</DialogContent>
		</Dialog>
	);
}
