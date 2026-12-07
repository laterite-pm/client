// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IconName } from "lucide-react/dynamic";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ColorPicker } from "@/components/ui/color-picker";
import { IconSelector } from "@/components/ui/icon-select";
import { CustomFieldOption } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

const DEFAULT_COLOR = "#3B82F6";

interface CustomFieldOptionDialogProps {
	projectId: string;
	fieldId: string;
	option?: CustomFieldOption;
	trigger: React.ReactElement;
}

export const CustomFieldOptionDialog: React.FC<CustomFieldOptionDialogProps> = ({ projectId, fieldId, option, trigger }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");
	const [color, setColor] = useState(DEFAULT_COLOR);
	const [icon, setIcon] = useState<IconName | null>(null);

	const save = useMutation({
		mutationFn: async () => {
			const body: Partial<CustomFieldOption> = {};

			if (!option) {
				body.option_name = name.trim();
				body.option_color = color;
				if (icon) body.option_icon = icon;
			} else {
				if (name.trim() !== option.option_name) body.option_name = name.trim();
				if (color !== option.option_color) body.option_color = color;
				if (icon !== option.option_icon && icon !== null) body.option_icon = icon;

				if (Object.keys(body).length === 0) return null;
			}

			const r = await sendServerRequest<{ option_id: string }, [], Partial<CustomFieldOption>>(
				{
					method: option ? "PUT" : "POST",
					url: option ? `/projects/${projectId}/fields/${fieldId}/options/${option.option_id}/update` : `/projects/${projectId}/fields/${fieldId}/options/create`,
					body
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
				toast.success(option ? t("projects:fields.custom.options.updated-toast") : t("projects:fields.custom.options.created-toast"));
				queryClient.invalidateQueries({ queryKey: ["project-custom-fields", projectId] });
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
			setName(option?.option_name ?? "");
			setColor(option?.option_color ?? DEFAULT_COLOR);
			setIcon(option?.option_icon ?? null);
		}
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogTrigger render={trigger} />

			<DialogContent className="sm:max-w-100">
				<DialogHeader>
					<DialogTitle>{option ? t("projects:fields.custom.options.edit-title") : t("projects:fields.custom.options.create-title")}</DialogTitle>
					<DialogDescription>{t("projects:fields.custom.options.dialog-description")}</DialogDescription>
				</DialogHeader>

				<FieldGroup className="py-4">
					<Field>
						<FieldLabel>{t("projects:fields.custom.name-label")}</FieldLabel>
						<Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("projects:fields.custom.options.name-placeholder")} />
					</Field>

					<Field>
						<FieldLabel>{t("projects:fields.custom.options.color-label")}</FieldLabel>
						<ColorPicker value={color} onChange={setColor} />
					</Field>

					<Field>
						<FieldLabel>{t("projects:fields.custom.options.icon-label")}</FieldLabel>
						<IconSelector value={icon} onSelect={setIcon} />
					</Field>
				</FieldGroup>

				<DialogFooter>
					<Button variant="outline" onClick={() => handleOpenChange(false)}>
						{t("projects:fields.custom.cancel")}
					</Button>

					<Button onClick={() => save.mutate()} disabled={name.trim().length === 0 || save.isPending} loading={save.isPending}>
						{option ? t("projects:fields.custom.save") : t("projects:fields.custom.options.create")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
