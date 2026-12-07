// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { CustomField, CustomFieldType } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

// A tags field is offered as a select field that allows multiple options.
const fieldTypes: CustomFieldType[] = ["text", "number", "date", "checkbox", "select", "url"];

interface CustomFieldDialogProps {
	projectId: string;
	field?: CustomField;
	trigger: React.ReactElement;
	onCreated?: (fieldId: string) => void;
}

export const CustomFieldDialog: React.FC<CustomFieldDialogProps> = ({ projectId, field, trigger, onCreated }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");
	const [type, setType] = useState<CustomFieldType>("text");
	const [multiple, setMultiple] = useState(false);

	const save = useMutation({
		mutationFn: async () => {
			if (field && name.trim() === field.field_name) return null;

			const r = await sendServerRequest<{ field_id: string }, [], Partial<CustomField>>(
				{
					method: field ? "PUT" : "POST",
					url: field ? `/projects/${projectId}/fields/${field.field_id}/update` : `/projects/${projectId}/fields/create`,
					body: field ? { field_name: name.trim() } : { field_name: name.trim(), field_type: type === "select" && multiple ? "tags" : type }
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
		onSuccess: (data) => {
			if (data !== null) {
				toast.success(field ? t("projects:fields.custom.updated-toast") : t("projects:fields.custom.created-toast"));
				queryClient.invalidateQueries({ queryKey: ["project-custom-fields", projectId] });

				const createdId = data.data?.[0]?.field_id;
				if (!field && createdId) onCreated?.(createdId);
			}

			setOpen(false);
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? t("projects:fields.custom.error-toast"));
		}
	});

	const handleOpenChange = (value: boolean) => {
		setOpen(value);

		if (value) {
			setName(field?.field_name ?? "");
			setType(field?.field_type === "tags" ? "select" : (field?.field_type ?? "text"));
			setMultiple(field?.field_type === "tags");
		}
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogTrigger render={trigger} />

			<DialogContent className="sm:max-w-100">
				<DialogHeader>
					<DialogTitle>{field ? t("projects:fields.custom.edit-title") : t("projects:fields.custom.create-title")}</DialogTitle>
					<DialogDescription>{t("projects:fields.custom.dialog-description")}</DialogDescription>
				</DialogHeader>

				<FieldGroup className="py-4">
					<Field>
						<FieldLabel>{t("projects:fields.custom.name-label")}</FieldLabel>
						<Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("projects:fields.custom.name-placeholder")} />
					</Field>

					<Field>
						<FieldLabel>{t("projects:fields.custom.type-label")}</FieldLabel>
						<Select value={type} onValueChange={(value: CustomFieldType) => setType(value)} disabled={field !== undefined}>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>

							<SelectContent>
								{fieldTypes.map((fieldType) => (
									<SelectItem key={fieldType} value={fieldType}>
										{t(`projects:fields.custom.types.${fieldType}`)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
						{field && <FieldDescription>{t("projects:fields.custom.type-fixed")}</FieldDescription>}
					</Field>

					{type === "select" && (
						<Field orientation="horizontal">
							<FieldContent>
								<FieldLabel htmlFor="field-multiple">{t("projects:fields.custom.multiple-label")}</FieldLabel>
								<FieldDescription>{t("projects:fields.custom.multiple-description")}</FieldDescription>
							</FieldContent>
							<Switch id="field-multiple" checked={multiple} disabled={field !== undefined} onCheckedChange={setMultiple} />
						</Field>
					)}
				</FieldGroup>

				<DialogFooter>
					<Button variant="outline" onClick={() => handleOpenChange(false)}>
						{t("projects:fields.custom.cancel")}
					</Button>

					<Button onClick={() => save.mutate()} disabled={name.trim().length === 0 || save.isPending} loading={save.isPending}>
						{field ? t("projects:fields.custom.save") : t("projects:fields.custom.create")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
