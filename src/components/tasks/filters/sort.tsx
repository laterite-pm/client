// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, CalendarClock, CaseSensitive, ChartSpline, Plus, SortAsc, SortDesc, UserRound, X, LucideIcon } from "lucide-react";
import { cn } from "@/lib/common/utils";
import { TaskGroupOrder } from "@/lib/common/tasks/groups";
import { TaskOrderColumn, TaskOrdering } from "@/components/tasks/query";
import { CustomField } from "@/lib/common/server/entity-types";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { fieldTypeIcons } from "@/components/projects/fields/fields-list";
import { fetch } from "@fetch";
import { useAuth } from "@auth";
import { taskOrderColumns } from "../query";

const columnIcons: Record<(typeof taskOrderColumns)[number], LucideIcon> = {
	status: ChartSpline,
	name: CaseSensitive,
	assignee: UserRound,
	due_start: Calendar,
	due_end: CalendarClock
};

interface TaskSortPopoverProps {
	value: TaskOrdering[];
	onChange: (ordering: TaskOrdering[]) => void;
	/** Association pair of the view, for listing the fields the tasks can be sorted on. */
	associationType: TaskAssociationType;
	associatedId: string;
}

export const TaskSortPopover = ({ value, onChange, associationType, associatedId }: TaskSortPopoverProps) => {
	const { t } = useTranslation("tasks");
	const auth = useAuth();
	const [open, setOpen] = useState(false);
	const [columnOpen, setColumnOpen] = useState(false);
	const [directionOpen, setDirectionOpen] = useState(false);
	const selectOpenRef = useRef(false);
	const isCustomSorting = value.length > 0;

	// Custom fields belong to a project. A task holds any number of tags, which gives no single value to sort on.
	const { data: fields } = useQuery({
		queryKey: ["project-custom-fields", associatedId],
		queryFn: async () => (await fetch<CustomField>({ method: "GET", url: `/projects/${associatedId}/fields` }, auth)) ?? [],
		enabled: associationType === "project"
	});

	const columns: Array<{ key: TaskOrderColumn; label: string; icon: LucideIcon }> = [
		...taskOrderColumns.map((column) => ({ key: column, label: t(`sort.columns.${column}`), icon: columnIcons[column] })),
		...(fields ?? [])
			.filter((field) => field.field_type !== "tags")
			.map((field) => ({ key: `field.${field.field_id}` as const, label: field.field_name, icon: fieldTypeIcons[field.field_type] }))
	];
	const unusedColumns = columns.filter((column) => !value.some((entry) => entry.column === column.key));

	// A view can still be sorted on a field that has since been deleted.
	useEffect(() => {
		if (!fields) return;

		const known = value.filter((entry) => columns.some((column) => column.key === entry.column));
		if (known.length !== value.length) onChange(known);
	}, [value, fields]);

	const clearSorting = () => {
		setColumnOpen(false);
		setDirectionOpen(false);
		onChange([]);
	};

	const addOrdering = (column: TaskOrderColumn) => {
		if (value.length === 0) {
			setColumnOpen(false);
			setDirectionOpen(true);
		}
		onChange([...value, { column, direction: "asc" }]);
	};

	const changeOrdering = (index: number, change: Partial<TaskOrdering>) => onChange(value.map((entry, i) => (i === index ? { ...entry, ...change } : entry)));

	const removeOrdering = (index: number) => onChange(value.filter((_, i) => i !== index));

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
				if (nextOpen && value.length === 0) {
					selectOpenRef.current = true;
					setColumnOpen(true);
				}
				if (!nextOpen) {
					setColumnOpen(false);
					setDirectionOpen(false);
				}
				setOpen(nextOpen);
			}}
		>
			<div className={cn("flex items-center rounded-md", isCustomSorting && "bg-primary/10 text-primary")}>
				<PopoverTrigger
					render={
						<Button
							icon="sort-asc"
							size="sm"
							variant="ghost-muted"
							aria-label={t("sort.label")}
							className={cn(isCustomSorting && "text-primary hover:bg-primary/15 w-auto rounded-r-none pr-1 pl-1.5")}
						>
							Sort
						</Button>
					}
				/>

				{isCustomSorting && (
					<Button
						icon={X}
						iconClassName="size-3"
						size="icon-sm"
						variant="ghost-muted"
						aria-label={t("sort.clear")}
						onClick={clearSorting}
						className="text-primary hover:bg-primary/15 w-auto rounded-l-none pr-1.5 pl-1"
					/>
				)}
			</div>

			<PopoverContent align="end" className="w-120">
				<div className="flex flex-col gap-1.5">
					<Label className="text-foreground-muted text-xs">{t("sort.sort-by")}</Label>

					{value.length === 0 && (
						<Select
							open={columnOpen}
							onOpenChange={(nextOpen) => {
								onSelectOpenChange(nextOpen);
								setColumnOpen(nextOpen);
							}}
							onValueChange={addOrdering}
						>
							<SelectTrigger className="min-w-0 flex-1" size="sm">
								<SelectValue placeholder={t("sort.add")} />
							</SelectTrigger>

							<SelectContent>
								{columns.map((column) => (
									<SelectItem key={column.key} value={column.key}>
										<column.icon />
										{column.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}

					{value.map((entry, index) => (
						<div key={entry.column} className="flex items-center gap-1.5">
							<Select value={entry.column} onOpenChange={onSelectOpenChange} onValueChange={(column: TaskOrderColumn) => changeOrdering(index, { column })}>
								<SelectTrigger className="min-w-0 flex-1" size="sm">
									<SelectValue />
								</SelectTrigger>

								<SelectContent>
									{/* A column can be sorted on once, so every row only offers its own and the unused ones. */}
									{columns
										.filter((column) => column.key === entry.column || unusedColumns.includes(column))
										.map((column) => (
											<SelectItem key={column.key} value={column.key}>
												<column.icon />
												{column.label}
											</SelectItem>
										))}
								</SelectContent>
							</Select>

							<Select
								value={entry.direction}
								open={index === 0 ? directionOpen : undefined}
								onOpenChange={(nextOpen) => {
									onSelectOpenChange(nextOpen);
									if (index === 0) setDirectionOpen(nextOpen);
								}}
								onValueChange={(direction: TaskGroupOrder) => changeOrdering(index, { direction })}
							>
								<SelectTrigger className="w-32 min-w-0 shrink-0" size="sm">
									<SelectValue />
								</SelectTrigger>

								<SelectContent>
									<SelectItem value="asc">
										<SortAsc />
										{t("sort.orders.asc")}
									</SelectItem>

									<SelectItem value="desc">
										<SortDesc />
										{t("sort.orders.desc")}
									</SelectItem>
								</SelectContent>
							</Select>

							<Button
								icon={X}
								iconClassName="size-3"
								size="icon-xs"
								variant="ghost-muted"
								aria-label={t("sort.remove")}
								onClick={() => removeOrdering(index)}
								className="shrink-0"
							/>
						</div>
					))}

					{value.length > 0 && unusedColumns.length > 0 && (
						<div className="border-t pt-2">
							<Button icon={Plus} size="xs" onClick={() => addOrdering(unusedColumns[0].key)} className="self-start">
								{t("sort.add")}
							</Button>
						</div>
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
};
