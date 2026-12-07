// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { TaskSection } from "@/lib/common/tasks/groups";
import { cn } from "@/lib/common/utils";
import { CustomField, CustomFieldOption } from "@/lib/common/server/entity-types";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";

interface TaskListSelectFieldCellProps {
	task: TaskSection["tasks"][number];
	field: CustomField;
	width: string;
	className: string;
	/** The id of the chosen option, null clears the field. */
	onChange?: (value: string | null) => void;
}

export const TaskListSelectFieldCell: React.FC<TaskListSelectFieldCellProps> = ({ task, field, width, className, onChange }) => {
	const { t } = useTranslation(["tasks", "common"]);
	const [search, setSearch] = useState("");
	const [open, setOpen] = useState(false);
	const selected = field.options.filter((option) => option.option_id === task.fields?.[field.field_id]);

	return (
		<div className={cn(className, "px-0")} style={{ width, minWidth: width }} onClick={(e) => e.stopPropagation()}>
			<Combobox
				items={field.options}
				value={selected}
				multiple
				open={open}
				inputValue={search}
				itemToStringLabel={(option: CustomFieldOption) => option.option_name}
				isItemEqualToValue={(option, value) => option.option_id === value.option_id}
				onOpenChange={(nextOpen) => {
					setOpen(nextOpen);
					if (!nextOpen) setSearch("");
				}}
				onValueChange={(options: CustomFieldOption[]) => {
					onChange?.(options.find((option) => option.option_id !== selected[0]?.option_id)?.option_id ?? null);
					setOpen(false);
					setSearch("");
				}}
				onInputValueChange={setSearch}
			>
				<ComboboxTrigger
					nativeButton={false}
					showIndicator={false}
					unstyled
					render={<div className={cn("flex h-full w-full cursor-pointer items-center overflow-hidden px-4", task.task_closed && "opacity-50")} />}
				>
					{selected.length ? (
						selected.map((option) => (
							<Badge key={option.option_id} color={option.option_color ?? undefined} icon={option.option_icon ?? undefined}>
								{option.option_name}
							</Badge>
						))
					) : (
						<Badge variant="ghost" className="border-dashed">
							{t("tasks:set-field", { name: field.field_name.toLowerCase() })}
						</Badge>
					)}
				</ComboboxTrigger>

				<ComboboxContent className="w-56 p-0" align="start">
					<ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />
					<ComboboxEmpty>{t("tasks:filter.empty")}</ComboboxEmpty>
					<ComboboxList>
						{(option: CustomFieldOption) => (
							<ComboboxItem key={option.option_id} value={option}>
								<Badge color={option.option_color ?? undefined} icon={option.option_icon ?? undefined}>
									{option.option_name}
								</Badge>
							</ComboboxItem>
						)}
					</ComboboxList>
				</ComboboxContent>
			</Combobox>
		</div>
	);
};
