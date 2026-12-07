// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxItem,
	ComboboxList,
	ComboboxValue,
	useComboboxAnchor
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar, CalendarClock, ChartSpline, CircleCheck, Plus, User as UserIcon, X, LucideIcon } from "lucide-react";
import { cn } from "@/lib/common/utils";
import { CustomField, User } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { TaskFilterEntry, TaskFilterName, taskFilterNames } from "@/components/tasks/query";
import { TaskAssociationType } from "@/lib/common/server/association-types";
import { useStatus } from "@/lib/common/status";
import { fieldTypeIcons } from "@/components/projects/fields/fields-list";
import { fetch, fetchSingle } from "@fetch";
import { useAuth } from "@auth";

const filterIcons: Record<(typeof taskFilterNames)[number], LucideIcon> = {
	status: ChartSpline,
	assignee: UserIcon,
	closed: CircleCheck,
	due_start: Calendar,
	due_end: CalendarClock
};

const valueInputClass = "h-7 min-w-0 flex-1 px-2 text-xs";

interface FilterOption {
	id: string;
	label: string;
}

interface TaskFilterChipsProps {
	options: FilterOption[];
	/** The "|"-joined ids of the selected options, or "" while the initial value is being chosen. */
	value: string;
	onChange: (value: string) => void;
	/** Called in place of `onChange` when the last selected option is removed. */
	onEmpty: () => void;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

const TaskFilterChips = ({ options, value, onChange, onEmpty, open, onOpenChange }: TaskFilterChipsProps) => {
	const { t } = useTranslation("tasks");
	const anchorRef = useComboboxAnchor();

	// A selected id without an option, such as the one of a deleted status, is listed under its id so it can still be removed.
	const selected = value ? value.split("|").map((id) => options.find((option) => option.id === id) ?? { id, label: id }) : [];

	return (
		<Combobox
			items={[...options, ...selected.filter((option) => !options.includes(option))]}
			value={selected}
			multiple
			open={open}
			itemToStringLabel={(option: FilterOption) => option.label}
			isItemEqualToValue={(option, other) => option.id === other.id}
			onOpenChange={onOpenChange}
			onValueChange={(next: FilterOption[]) => {
				if (next.length) {
					onChange(next.map((option) => option.id).join("|"));
				} else {
					onEmpty();
				}
			}}
		>
			<ComboboxChips ref={anchorRef} className="min-w-0 flex-1">
				<ComboboxValue>
					{(chips: FilterOption[]) => (
						<>
							{chips.map((option) => (
								<ComboboxChip key={option.id} aria-label={option.label}>
									{option.label}
								</ComboboxChip>
							))}
							<ComboboxChipsInput />
						</>
					)}
				</ComboboxValue>
			</ComboboxChips>

			<ComboboxContent className="p-0" align="start" anchor={anchorRef}>
				<ComboboxEmpty>{t("filter.empty")}</ComboboxEmpty>
				<ComboboxList>
					{(option: FilterOption) => (
						<ComboboxItem key={option.id} value={option}>
							{option.label}
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
};

interface TaskFilterPopoverProps {
	value: TaskFilterEntry[];
	onChange: (filtering: TaskFilterEntry[]) => void;
	/** Association pair of the view, for listing the statuses and fields the tasks can be filtered on. */
	associationType: TaskAssociationType;
	associatedId: string;
}

export const TaskFilterPopover = ({ value, onChange, associationType, associatedId }: TaskFilterPopoverProps) => {
	const { t } = useTranslation("tasks");
	const auth = useAuth();
	const [open, setOpen] = useState(false);
	const [addFilterOpen, setAddFilterOpen] = useState(false);
	const [openChipsIndex, setOpenChipsIndex] = useState<number | null>(null);
	// The dropdowns of the selects and chips lie outside the popover, so a click in or out of one would close the popover with it.
	const selectOpenRef = useRef(false);
	const hasFilters = value.length > 0;

	const { statuses } = useStatus("task", associationType, associatedId);

	const { data: users } = useQuery({
		queryKey: ["users", "task-filter"],
		queryFn: async () => {
			const result = await fetchSingle<RowWithMeta<User>>({ method: "GET", url: "/users", params: { search: "", columns: ["first_name", "last_name", "user_id"] } }, auth);
			return result?.data ?? [];
		},
		enabled: open,
		staleTime: 20_000
	});

	// Custom fields belong to a project.
	const { data: fields } = useQuery({
		queryKey: ["project-custom-fields", associatedId],
		queryFn: async () => (await fetch<CustomField>({ method: "GET", url: `/projects/${associatedId}/fields` }, auth)) ?? [],
		enabled: associationType === "project"
	});

	const names: Array<{ key: TaskFilterName; label: string; icon: LucideIcon }> = [
		...taskFilterNames.map((name) => ({ key: name, label: t(`filter.names.${name}`), icon: filterIcons[name] })),
		...(fields ?? []).map((field) => ({ key: `field.${field.field_id}` as const, label: field.field_name, icon: fieldTypeIcons[field.field_type] }))
	];
	const unusedNames = names.filter((name) => !value.some((entry) => entry.name === name.key));

	// A view can still be filtered on a field that has since been deleted.
	useEffect(() => {
		if (!fields) return;

		const known = value.filter((entry) => names.some((name) => name.key === entry.name));
		if (known.length !== value.length) onChange(known);
	}, [value, fields]);

	// The control the value of a filter is picked with. The type of a field decides its control, so it has none until the fields are loaded.
	const filterControl = (name: TaskFilterName) => {
		const fieldType = fields?.find(({ field_id }) => `field.${field_id}` === name)?.field_type;

		if (name === "status" || name === "assignee" || fieldType === "select" || fieldType === "tags") return "chips";
		if (name === "closed" || fieldType === "checkbox") return "toggle";
		if (name === "due_start" || name === "due_end" || fieldType === "date") return "dates";
		if (fieldType === "number") return "numbers";
		if (fieldType === "text" || fieldType === "url") return "text";
	};

	const defaultFilterValue = (name: TaskFilterName): string => {
		switch (filterControl(name)) {
			case "toggle":
				// A new filter shows the open tasks, or the ones with the box checked.
				return name === "closed" ? "false" : "true";
			case "dates":
				// From today on.
				return `${format(new Date(), "yyyy-MM-dd")}..`;
			case "numbers":
				// A range with both sides still empty.
				return "..";
			default:
				return "";
		}
	};

	const changeFilter = (index: number, entry: TaskFilterEntry) => onChange(value.map((existing, i) => (i === index ? entry : existing)));

	const removeFilter = (index: number) => {
		setOpenChipsIndex(null);
		onChange(value.filter((_, i) => i !== index));
	};

	const addFilter = (name: TaskFilterName) => {
		setAddFilterOpen(false);
		// The chips of a new filter open right away.
		if (filterControl(name) === "chips") setOpenChipsIndex(value.length);
		onChange([...value, { name, value: defaultFilterValue(name) }]);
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

	const renderFilterValue = (entry: TaskFilterEntry, index: number) => {
		const field = fields?.find(({ field_id }) => `field.${field_id}` === entry.name);
		const onValueChange = (nextValue: string) => changeFilter(index, { ...entry, value: nextValue });

		switch (filterControl(entry.name)) {
			case "chips": {
				let options: FilterOption[];
				if (field) {
					options = [{ id: "none", label: t("filter.none.field") }, ...field.options.map((option) => ({ id: option.option_id, label: option.option_name }))];
				} else if (entry.name === "status") {
					options = [{ id: "none", label: t("filter.none.status") }, ...(statuses ?? []).map((status) => ({ id: status.status_id, label: status.status_name }))];
				} else {
					options = [
						{ id: "none", label: t("filter.none.assignee") },
						...(users ?? []).map((user) => ({ id: user.user_id, label: `${user.first_name} ${user.last_name}` }))
					];
				}

				return (
					<TaskFilterChips
						options={options}
						value={entry.value}
						onChange={onValueChange}
						onEmpty={() => removeFilter(index)}
						open={openChipsIndex === index}
						onOpenChange={(nextOpen) => {
							onSelectOpenChange(nextOpen);
							// Closing the chips before an option is picked drops the filter.
							if (!nextOpen && !entry.value) {
								removeFilter(index);
								return;
							}
							setOpenChipsIndex(nextOpen ? index : null);
						}}
					/>
				);
			}
			case "toggle":
				return (
					<Select value={entry.value} onOpenChange={onSelectOpenChange} onValueChange={onValueChange}>
						<SelectTrigger className="min-w-0 flex-1" size="sm">
							<SelectValue />
						</SelectTrigger>

						<SelectContent>
							<SelectItem value="false">{field ? t("filter.checkbox.false") : t("filter.closed.false")}</SelectItem>
							<SelectItem value="true">{field ? t("filter.checkbox.true") : t("filter.closed.true")}</SelectItem>
						</SelectContent>
					</Select>
				);
			case "dates": {
				const [from, to] = entry.value.split("..");

				return (
					<div className="flex min-w-0 flex-1 items-center gap-1">
						<Input type="date" value={from} onChange={(event) => onValueChange(`${event.target.value}..${to}`)} className={valueInputClass} />
						<span className="text-foreground-muted text-xs">–</span>
						<Input type="date" value={to} onChange={(event) => onValueChange(`${from}..${event.target.value}`)} className={valueInputClass} />
					</div>
				);
			}
			case "numbers": {
				const [from, to] = entry.value.split("..");

				return (
					<div className="flex min-w-0 flex-1 items-center gap-1">
						<Input
							type="number"
							value={from}
							placeholder={t("filter.number-min")}
							onChange={(event) => onValueChange(`${event.target.value}..${to}`)}
							className={valueInputClass}
						/>
						<span className="text-foreground-muted text-xs">–</span>
						<Input
							type="number"
							value={to}
							placeholder={t("filter.number-max")}
							onChange={(event) => onValueChange(`${from}..${event.target.value}`)}
							className={valueInputClass}
						/>
					</div>
				);
			}
			case "text":
				return (
					<Input
						value={entry.value}
						placeholder={t("filter.text-placeholder")}
						// A comma separates the filters in the request to the backend.
						onChange={(event) => onValueChange(event.target.value.replaceAll(",", ""))}
						className={valueInputClass}
					/>
				);
			default:
				return null;
		}
	};

	return (
		<Popover
			open={open}
			onOpenChange={(nextOpen) => {
				if (!nextOpen && selectOpenRef.current) return;
				// Without filters the popover opens straight into picking the first one.
				if (nextOpen && !hasFilters) {
					selectOpenRef.current = true;
					setAddFilterOpen(true);
				}
				if (!nextOpen) {
					setAddFilterOpen(false);
					setOpenChipsIndex(null);
				}
				setOpen(nextOpen);
			}}
		>
			<div className={cn("flex items-center rounded-md", hasFilters && "bg-primary/10 text-primary")}>
				<PopoverTrigger
					render={
						<Button
							icon="filter"
							size="sm"
							variant="ghost-muted"
							aria-label={t("filter.label")}
							className={cn(hasFilters && "text-primary hover:bg-primary/15 w-auto rounded-r-none pr-1 pl-1.5")}
						>
							Filter
						</Button>
					}
				/>

				{hasFilters && (
					<Button
						icon={X}
						size="icon-sm"
						variant="ghost-muted"
						aria-label={t("filter.clear")}
						onClick={() => {
							setOpenChipsIndex(null);
							onChange([]);
						}}
						className="text-primary hover:bg-primary/15 w-auto rounded-l-none pr-1.5 pl-1"
					/>
				)}
			</div>

			<PopoverContent align="end" className="w-120">
				<div className="flex flex-col gap-1.5">
					<Label className="text-foreground-muted text-xs">{t("filter.filter-by")}</Label>

					{!hasFilters && (
						<Select
							open={addFilterOpen}
							onOpenChange={(nextOpen) => {
								onSelectOpenChange(nextOpen);
								setAddFilterOpen(nextOpen);
							}}
							onValueChange={addFilter}
						>
							<SelectTrigger size="sm">
								<SelectValue placeholder={t("filter.add")} />
							</SelectTrigger>

							<SelectContent>
								{names.map((name) => (
									<SelectItem key={name.key} value={name.key}>
										<name.icon />
										{name.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}

					{value.map((entry, index) => (
						<div key={entry.name} className="flex items-center gap-1.5">
							<Select
								value={entry.name}
								onOpenChange={onSelectOpenChange}
								onValueChange={(name: TaskFilterName) => {
									if (filterControl(name) === "chips") setOpenChipsIndex(index);
									changeFilter(index, { name, value: defaultFilterValue(name) });
								}}
							>
								<SelectTrigger className="w-36 min-w-0 shrink-0" size="sm">
									<SelectValue />
								</SelectTrigger>

								<SelectContent>
									{/* A filter can be applied once, so every row only offers its own and the unused ones. */}
									{names
										.filter((name) => name.key === entry.name || unusedNames.includes(name))
										.map((name) => (
											<SelectItem key={name.key} value={name.key}>
												<name.icon />
												{name.label}
											</SelectItem>
										))}
								</SelectContent>
							</Select>

							{renderFilterValue(entry, index)}

							<Button
								icon={X}
								iconClassName="size-3"
								size="icon-xs"
								variant="ghost-muted"
								aria-label={t("filter.remove")}
								onClick={() => removeFilter(index)}
								className="shrink-0"
							/>
						</div>
					))}

					{hasFilters && unusedNames.length > 0 && (
						<div className="border-t pt-2">
							<Button icon={Plus} size="xs" onClick={() => addFilter(unusedNames[0].key)} className="self-start">
								{t("filter.add")}
							</Button>
						</div>
					)}
				</div>
			</PopoverContent>
		</Popover>
	);
};
