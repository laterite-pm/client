// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/common/utils";
import { Status } from "@/lib/common/server/entity-types";
import { useTranslation } from "react-i18next";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { useStatus } from "@/lib/common/status";

interface StatusSelectProps {
	onChange?: (status_id: Status) => void;
	className?: string;
	triggerClassName?: string;
	type: Status["status_type"];
	defaultSelected?: string;
	associationType?: "project";
	associatedId?: string;
	disabled?: boolean;
}

export function StatusSelect({ onChange, className, type, defaultSelected, associationType, associatedId, triggerClassName, disabled = false }: StatusSelectProps) {
	const { t } = useTranslation("status");
	const { t: tCommon } = useTranslation("common");
	const { statuses } = useStatus(type, associationType, associatedId);
	// Starts out selected when the statuses are already cached, so a freshly mounted select doesn't flash as unset.
	const [selected, setSelected] = useState<Status | null>(() => statuses?.find((s) => s.status_id === defaultSelected) ?? null);
	const [search, setSearch] = useState("");
	const [open, setOpen] = useState(false);

	useEffect(() => {
		if (typeof defaultSelected !== "undefined") {
			const s = statuses?.find((s) => s.status_id === defaultSelected);
			if (s && s.status_id !== selected?.status_id) {
				setSelected(s);
			}
		}
	}, [defaultSelected, statuses]);

	const handleSelect = (value: Status | null) => {
		if (value) {
			onChange?.(value);
			setSelected(value);
		}

		setOpen(false);
		setSearch("");
	};

	if (disabled) {
		return (
			<div className={cn("flex items-center", triggerClassName)}>
				{selected !== null ? (
					<Badge color={selected.status_color} icon={selected.status_icon} className={className}>
						{selected.status_name}
					</Badge>
				) : (
					<span className="text-foreground-muted text-sm">—</span>
				)}
			</div>
		);
	}

	return (
		<Combobox
			items={statuses ?? []}
			value={selected}
			open={open}
			inputValue={search}
			itemToStringLabel={(status: Status) => status.status_name}
			isItemEqualToValue={(status, value) => status.status_id === value.status_id}
			onOpenChange={(value) => {
				setOpen(value);

				if (!value) {
					setSearch("");
				}
			}}
			onValueChange={handleSelect}
			onInputValueChange={(value, { reason }) => {
				setSearch(value);

				if (reason !== "item-press") {
					setOpen(true);
				}
			}}
		>
			<ComboboxTrigger
				showIndicator={false}
				unstyled
				render={
					<Button
						variant="ghost"
						className={cn("flex h-auto justify-start p-0 hover:bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0", triggerClassName)}
					/>
				}
			>
				<>
					{selected !== null ? (
						<Badge color={selected.status_color} icon={selected.status_icon} className={cn("cursor-pointer pr-1", className)}>
							{selected.status_name}
							<ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />
						</Badge>
					) : (
						<Badge variant="ghost" className="border-dashed">
							{t("Set status")}
						</Badge>
					)}
				</>
			</ComboboxTrigger>

			<ComboboxContent className="w-56 p-0" align="start">
				<ComboboxInput placeholder={tCommon("searchbar-placeholder")} showTrigger={false} />
				<ComboboxEmpty>{t("not-found")}</ComboboxEmpty>
				<ComboboxList>
					{(option: Status) => (
						<ComboboxItem key={option.status_id} value={option}>
							<div className="flex items-center">
								<Badge color={option.status_color} icon={option.status_icon}>
									{option.status_name}
								</Badge>
							</div>
						</ComboboxItem>
					)}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}
