// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarClock, ChartSpline, SortAsc, SortDesc, TableRowsSplit, X, User, LucideIcon } from "lucide-react";
import { cn } from "@/lib/common/utils";
import { TaskGroupBy, TaskGroupOrder, TaskGrouping } from "@/lib/common/tasks/groups";
import { CustomField } from "@/lib/common/server/entity-types";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { fetch } from "@fetch";
import { useAuth } from "@auth";
import { fieldTypeIcons } from "@/components/projects/fields/fields-list";
import { defaultGrouping } from "../query";

const groupByOptions: Array<{ key: Exclude<TaskGroupBy, "field">; icon: LucideIcon }> = [
	{ key: "sections", icon: TableRowsSplit },
	{ key: "status", icon: ChartSpline },
	{ key: "assignee", icon: User },
	{ key: "due", icon: CalendarClock }
];

interface TaskGroupByPopoverProps {
	value: TaskGrouping;
	onChange: (grouping: TaskGrouping) => void;
	/** Association pair of the view, for listing the fields the tasks can be grouped by. */
	associationType: TaskAssociationType;
	associatedId: string;
}

export const TaskGroupByPopover = ({ value, onChange, associationType, associatedId }: TaskGroupByPopoverProps) => {
	const { t } = useTranslation("tasks");
	const auth = useAuth();
	const [open, setOpen] = useState(false);
	const [groupByOpen, setGroupByOpen] = useState(false);
	const [orderOpen, setOrderOpen] = useState(false);
	const selectOpenRef = useRef(false);
	const isCustomGrouping = value.by !== defaultGrouping.by;

	// Custom fields belong to a project. A select or tags field is grouped by its options, a date field like the due date.
	const { data: fields } = useQuery({
		queryKey: ["project-custom-fields", associatedId],
		queryFn: async () => (await fetch<CustomField>({ method: "GET", url: `/projects/${associatedId}/fields` }, auth)) ?? [],
		enabled: associationType === "project"
	});
	const groupableFields = fields?.filter((field) => field.field_type === "select" || field.field_type === "tags" || field.field_type === "date") ?? [];

	// A view can still be grouped by a field that has since been deleted.
	useEffect(() => {
		if (value.by === "field" && fields && !groupableFields.some((field) => field.field_id === value.fieldId)) onChange(defaultGrouping);
	}, [value.by, value.fieldId, fields]);

	const clearGrouping = () => {
		setGroupByOpen(false);
		setOrderOpen(false);
		onChange(defaultGrouping);
	};

	const onSelectOpenChange = (selectOpen: boolean) => {
		if (selectOpen) {
			selectOpenRef.current = true;
		} else {
			// Release only after the dismiss handler for this same click has run.
			setTimeout(() => {
				selectOpenRef.current = false;
			}, 0);
		}
	};

	return (
		<Popover
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen && selectOpenRef.current) return;
				if (nextOpen && !isCustomGrouping) {
					selectOpenRef.current = true;
					setGroupByOpen(true);
				}
				if (!nextOpen) {
					setGroupByOpen(false);
					setOrderOpen(false);
				}
				setOpen(nextOpen);
			}}
		>
			<div className={cn("flex items-center rounded-md", isCustomGrouping && "bg-primary/10 text-primary")}>
				<PopoverTrigger
					render={
						<Button
							icon="group"
							size="sm"
							variant="ghost-muted"
							aria-label={t("group.label")}
							className={cn(isCustomGrouping && "text-primary hover:bg-primary/15 w-auto rounded-r-none pr-1 pl-1.5")}
						>
							Group
						</Button>
					}
				/>

				{isCustomGrouping && (
					<Button
						icon={X}
						iconClassName="size-3"
						size="icon-sm"
						variant="ghost-muted"
						aria-label={t("group.clear")}
						onClick={clearGrouping}
						className="text-primary hover:bg-primary/15 w-auto rounded-l-none pr-1.5 pl-1"
					/>
				)}
			</div>

			<PopoverContent align="end" className="w-80">
				<div className="flex flex-col gap-1.5">
					<Label className="text-foreground-muted text-xs">{t("group.group-by")}</Label>

					<Select
						value={!isCustomGrouping ? "" : value.by === "field" ? `field.${value.fieldId}` : value.by}
						open={groupByOpen}
						onOpenChange={(nextOpen) => {
							onSelectOpenChange(nextOpen);
							setGroupByOpen(nextOpen);
						}}
						onValueChange={(selected: string) => {
							const [by, fieldId] = selected.split(".");
							setGroupByOpen(false);
							setOrderOpen(by !== defaultGrouping.by);
							onChange({ ...value, by: by as TaskGroupBy, fieldId });
						}}
					>
						<SelectTrigger className="w-full min-w-0" size="sm">
							<SelectValue placeholder={t("group.group-by")} />
						</SelectTrigger>

						<SelectContent>
							{groupByOptions.map((option) => (
								<SelectItem key={option.key} value={option.key}>
									<option.icon />
									{t(`group.by.${option.key}`)}
								</SelectItem>
							))}

							{groupableFields.map((field) => {
								const Icon = fieldTypeIcons[field.field_type];

								return (
									<SelectItem key={field.field_id} value={`field.${field.field_id}`}>
										<Icon />
										{field.field_name}
									</SelectItem>
								);
							})}
						</SelectContent>
					</Select>
				</div>

				{isCustomGrouping && (
					<div className="flex flex-col gap-1.5">
						<Label className="text-foreground-muted text-xs">{t("group.order")}</Label>

						<Select
							value={value.order}
							open={orderOpen}
							onOpenChange={(nextOpen) => {
								onSelectOpenChange(nextOpen);
								setOrderOpen(nextOpen);
							}}
							onValueChange={(order: TaskGroupOrder) => onChange({ ...value, order })}
						>
							<SelectTrigger className="w-full min-w-0" size="sm">
								<SelectValue />
							</SelectTrigger>

							<SelectContent>
								<SelectItem value="asc">
									<SortAsc />
									{t("group.orders.asc")}
								</SelectItem>

								<SelectItem value="desc">
									<SortDesc />
									{t("group.orders.desc")}
								</SelectItem>
							</SelectContent>
						</Select>
					</div>
				)}

				<div className="flex items-center justify-between gap-2">
					<Label htmlFor="group-show-empty" className="text-foreground-muted text-xs">
						{t("group.show-empty")}
					</Label>

					<Switch id="group-show-empty" checked={value.showEmpty ?? true} onCheckedChange={(showEmpty) => onChange({ ...value, showEmpty })} />
				</div>
			</PopoverContent>
		</Popover>
	);
};
