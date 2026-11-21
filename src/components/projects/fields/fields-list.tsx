// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Calendar, CircleDashed, CircleDot, Hash, Link, Plus, SquareCheck, Tags, Type, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/common/utils";
import { CustomField, CustomFieldType } from "@/lib/common/server/entity-types";
import { CustomFieldDialog } from "./custom-field-dialog";

export const fieldTypeIcons: Record<CustomFieldType, LucideIcon> = {
	text: Type,
	number: Hash,
	date: Calendar,
	checkbox: SquareCheck,
	select: CircleDot,
	tags: Tags,
	url: Link
};

interface FieldsListProps {
	projectId: string;
	fields: CustomField[];
	selected: string;
	onSelect: (selected: string) => void;
}

export const FieldsList: React.FC<FieldsListProps> = ({ projectId, fields, selected, onSelect }) => {
	const { t } = useTranslation();

	const rows = [
		{ id: "status", name: t("projects:fields.statuses.title"), icon: CircleDashed },
		...fields.map((field) => ({ id: field.field_id, name: field.field_name, icon: fieldTypeIcons[field.field_type] }))
	];

	return (
		<div className="border-border w-full border-b lg:border-r lg:border-b-0">
			<CardHeader className="sm:pb-4">
				<CardTitle>{t("projects:fields.custom.list-title")}</CardTitle>
			</CardHeader>

			<CardContent className="flex flex-col gap-0.5 sm:pt-0">
				{rows.map((row) => (
					<button
						key={row.id}
						type="button"
						aria-current={selected === row.id}
						onClick={() => onSelect(row.id)}
						className={cn(
							"hover:bg-background-elevated flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium transition-colors focus-visible:ring-1 focus-visible:outline-hidden",
							selected === row.id && "bg-background-elevated inset-ring-border inset-ring"
						)}
					>
						<row.icon className="text-foreground-muted size-4 shrink-0" />
						<span className="truncate">{row.name}</span>
					</button>
				))}

				<CustomFieldDialog
					projectId={projectId}
					onCreated={onSelect}
					trigger={
						<button
							type="button"
							className="text-foreground-muted hover:bg-background-elevated hover:text-foreground flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm font-medium transition-colors focus-visible:ring-1 focus-visible:outline-hidden"
						>
							<Plus className="size-4 shrink-0" />
							{t("projects:fields.custom.add")}
						</button>
					}
				/>
			</CardContent>
		</div>
	);
};
