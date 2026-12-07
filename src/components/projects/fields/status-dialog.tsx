// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { IconName } from "lucide-react/dynamic";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldContent, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ColorPicker } from "@/components/ui/color-picker";
import { IconSelector } from "@/components/ui/icon-select";
import { Switch } from "@/components/ui/switch";
import { Status } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

const DEFAULT_COLOR = "#3B82F6";

/** Create body: flattened status data plus the association pair; update body: a partial Status. */
type StatusBody = Partial<Status> & {
	association_type?: "project";
	associated_id?: string;
};

interface StatusDialogProps {
	projectId: string;
	/** When set, the dialog edits this status instead of creating a new one. */
	status?: Status;
	/** Rendered as the dialog trigger. */
	trigger: React.ReactElement;
}

export const StatusDialog: React.FC<StatusDialogProps> = ({ projectId, status, trigger }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");
	const [color, setColor] = useState(DEFAULT_COLOR);
	const [icon, setIcon] = useState<IconName | null>(null);
	const [isFinal, setIsFinal] = useState(false);

	const save = useMutation({
		mutationFn: async () => {
			const body: StatusBody = {};

			if (!status) {
				body.status_type = "task";
				body.association_type = "project";
				body.associated_id = projectId;
				body.status_name = name.trim();
				body.status_color = color;
				if (icon) body.status_icon = icon;
				if (isFinal) body.status_is_final = true;
			} else {
				if (name.trim() !== status.status_name) body.status_name = name.trim();
				if (color !== status.status_color) body.status_color = color;
				if (icon !== status.status_icon && icon !== null) body.status_icon = icon;
				if (isFinal !== status.status_is_final) body.status_is_final = isFinal;

				if (Object.keys(body).length === 0) return null;
			}

			const r = await sendServerRequest<{ status_id: string }, [], StatusBody>(
				{
					method: status ? "PUT" : "POST",
					url: status ? `/statuses/${status.status_id}/update` : "/statuses/create",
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
				toast.success(status ? t("projects:fields.statuses.updated-toast") : t("projects:fields.statuses.created-toast"));
				queryClient.invalidateQueries({ queryKey: ["project-statuses", projectId] });
				queryClient.invalidateQueries({ queryKey: ["statuses"] });
			}

			setOpen(false);
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? t("projects:fields.statuses.error-toast"));
		}
	});

	const handleOpenChange = (value: boolean) => {
		setOpen(value);

		if (value) {
			setName(status?.status_name ?? "");
			setColor(status?.status_color ?? DEFAULT_COLOR);
			setIcon(status?.status_icon ?? null);
			setIsFinal(status?.status_is_final ?? false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogTrigger render={trigger} />

			<DialogContent className="sm:max-w-100">
				<DialogHeader>
					<DialogTitle>{status ? t("projects:fields.statuses.edit-title") : t("projects:fields.statuses.create-title")}</DialogTitle>
					<DialogDescription>{t("projects:fields.statuses.dialog-description")}</DialogDescription>
				</DialogHeader>

				<FieldGroup className="py-4">
					<Field>
						<FieldLabel>{t("projects:fields.statuses.name-label")}</FieldLabel>
						<Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("projects:fields.statuses.name-placeholder")} />
					</Field>

					<Field>
						<FieldLabel>{t("projects:fields.statuses.color-label")}</FieldLabel>
						<ColorPicker value={color} onChange={setColor} />
					</Field>

					<Field>
						<FieldLabel>{t("projects:fields.statuses.icon-label")}</FieldLabel>
						<IconSelector value={icon} onSelect={setIcon} />
					</Field>

					<Field orientation="horizontal">
						<FieldContent>
							<FieldLabel>{t("projects:fields.statuses.final-label")}</FieldLabel>
							<FieldDescription>{t("projects:fields.statuses.final-description")}</FieldDescription>
						</FieldContent>
						<Switch checked={isFinal} onCheckedChange={setIsFinal} />
					</Field>
				</FieldGroup>

				<DialogFooter>
					<Button variant="outline" onClick={() => handleOpenChange(false)}>
						{t("projects:fields.statuses.cancel")}
					</Button>

					<Button onClick={() => save.mutate()} disabled={name.trim().length === 0 || save.isPending} loading={save.isPending}>
						{status ? t("projects:fields.statuses.save") : t("projects:fields.statuses.create")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
