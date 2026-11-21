// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CustomField, CustomFieldConfig, CustomFieldOption } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { taskSectionsQueryKey } from "@/components/tasks/query";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { CustomFieldDialog } from "./custom-field-dialog";
import { CustomFieldOptionDialog } from "./custom-field-option-dialog";
import { DeleteCustomFieldDialog } from "./delete-custom-field-dialog";
import { DeleteCustomFieldOptionDialog } from "./delete-custom-field-option-dialog";
import { FieldOptionRows } from "./field-option-rows";
import { fieldTypeIcons } from "./fields-list";

export const CustomFieldPanel: React.FC<{ projectId: string; field: CustomField }> = ({ projectId, field }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const TypeIcon = fieldTypeIcons[field.field_type];
	const hasOptions = field.field_type === "select" || field.field_type === "tags";
	const alphabetical = field.field_config?.option_order === "alphabetical";

	const saveConfig = useMutation({
		mutationFn: async (config: CustomFieldConfig) => {
			const r = await sendServerRequest<Record<string, unknown>, [], Partial<CustomField>>(
				{
					method: "PUT",
					url: `/projects/${projectId}/fields/${field.field_id}/update`,
					body: { field_config: config }
				},
				auth
			);

			return r.match(
				(d) => d,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["project-custom-fields", projectId] });
			// The tasks carry their value in the shape the config asks for.
			queryClient.invalidateQueries({ queryKey: taskSectionsQueryKey });
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? t("projects:fields.custom.error-toast"));
		}
	});

	return (
		<div className="w-full">
			<CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
				<div className="flex min-w-0 items-start gap-3">
					<div className="bg-background-elevated text-foreground-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
						<TypeIcon className="size-4" />
					</div>

					<div className="flex min-w-0 flex-col space-y-1.5">
						<CardTitle className="truncate">{field.field_name}</CardTitle>
						<CardDescription>
							{t(`projects:fields.custom.types.${field.field_type}`)} · {t(`projects:fields.custom.type-descriptions.${field.field_type}`)}
						</CardDescription>
					</div>
				</div>

				<div className="flex items-center gap-1">
					<CustomFieldDialog projectId={projectId} field={field} trigger={<Button variant="ghost" size="icon-sm" icon={Pencil} />} />
					<DeleteCustomFieldDialog projectId={projectId} field={field} />
				</div>
			</CardHeader>

			<CardContent className="flex flex-col gap-8">
				{field.field_type === "date" && (
					<section className="flex flex-col gap-3">
						<h3 className="text-foreground-muted text-sm font-medium">{t("projects:fields.custom.settings.title")}</h3>

						<Field orientation="horizontal" className="border-border rounded-md border px-3 py-2.5">
							<FieldContent>
								<FieldLabel htmlFor="field-date-range">{t("projects:fields.custom.settings.range-label")}</FieldLabel>
								<FieldDescription>{t("projects:fields.custom.settings.range-description")}</FieldDescription>
							</FieldContent>
							<Switch
								id="field-date-range"
								checked={field.field_config?.range ?? false}
								disabled={saveConfig.isPending}
								onCheckedChange={(range) => saveConfig.mutate({ range })}
							/>
						</Field>
					</section>
				)}

				{hasOptions && (
					<>
						<section className="flex flex-col gap-3">
							<h3 className="text-foreground-muted text-sm font-medium">{t("projects:fields.custom.settings.title")}</h3>

							<Field className="border-border rounded-md border px-3 py-2.5">
								<FieldContent>
									<FieldLabel>{t("projects:fields.custom.settings.option-order-label")}</FieldLabel>
									<FieldDescription>{t("projects:fields.custom.settings.option-order-description")}</FieldDescription>
								</FieldContent>
								<Select
									value={alphabetical ? "alphabetical" : "custom"}
									disabled={saveConfig.isPending}
									onValueChange={(option_order: NonNullable<CustomFieldConfig["option_order"]>) => saveConfig.mutate({ option_order })}
								>
									<SelectTrigger size="sm">
										<SelectValue />
									</SelectTrigger>

									<SelectContent>
										<SelectItem value="custom">{t("projects:fields.custom.settings.option-order.custom")}</SelectItem>
										<SelectItem value="alphabetical">{t("projects:fields.custom.settings.option-order.alphabetical")}</SelectItem>
									</SelectContent>
								</Select>
							</Field>
						</section>

						<section className="flex flex-col gap-3">
							<h3 className="text-foreground-muted text-sm font-medium">
								{t("projects:fields.custom.options.title")} · {field.options.length}
							</h3>

							<FieldOptionRows
								options={field.options.map((option) => ({
									id: option.option_id,
									name: option.option_name,
									color: option.option_color,
									icon: option.option_icon,
									orderKey: option.option_order_key,
									actions: (
										<>
											<CustomFieldOptionDialog
												projectId={projectId}
												fieldId={field.field_id}
												option={option}
												trigger={<Button variant="ghost-muted" size="icon-xs" icon={Pencil} />}
											/>
											<DeleteCustomFieldOptionDialog projectId={projectId} fieldId={field.field_id} option={option} />
										</>
									)
								}))}
								onMove={alphabetical ? undefined : async (optionId, orderKey) => {
									const r = await sendServerRequest<Record<string, unknown>, [], Partial<CustomFieldOption>>(
										{
											method: "PUT",
											url: `/projects/${projectId}/fields/${field.field_id}/options/${optionId}/update`,
											body: { option_order_key: orderKey }
										},
										auth
									);

									await r.match(
										() => queryClient.invalidateQueries({ queryKey: ["project-custom-fields", projectId] }),
										(err) => {
											toast.error(err.message ?? t("projects:fields.custom.error-toast"));
										}
									);
								}}
								onAdd={async (name, color) => {
									const r = await sendServerRequest<{ option_id: string }, [], Partial<CustomFieldOption>>(
										{
											method: "POST",
											url: `/projects/${projectId}/fields/${field.field_id}/options/create`,
											body: { option_name: name, option_color: color }
										},
										auth
									);

									r.match(
										() => {
											queryClient.invalidateQueries({ queryKey: ["project-custom-fields", projectId] });
										},
										(err) => {
											toast.error(err.message ?? t("projects:fields.custom.error-toast"));
										}
									);
								}}
							/>
						</section>
					</>
				)}

				{field.field_type !== "date" && !hasOptions && (
					<Empty className="py-10">
						<EmptyMedia variant="icon">
							<TypeIcon />
						</EmptyMedia>
						<EmptyHeader>
							<EmptyTitle>{t("projects:fields.custom.settings.none-title")}</EmptyTitle>
							<EmptyDescription>{t("projects:fields.custom.settings.none-description")}</EmptyDescription>
						</EmptyHeader>
					</Empty>
				)}
			</CardContent>
		</div>
	);
};
