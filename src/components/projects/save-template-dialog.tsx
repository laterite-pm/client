// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Project, Template } from "@/lib/common/server/entity-types";

interface SaveTemplateDialogProps {
	project: Pick<Project, "project_id" | "project_name" | "project_icon" | "project_color">;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export const SaveTemplateDialog: React.FC<SaveTemplateDialogProps> = ({ project, open, onOpenChange }) => {
	const { t } = useTranslation("projects");
	const auth = useAuth();
	const queryClient = useQueryClient();
	const canCreate = auth.hasPermission("templates:create");
	const canReplace = auth.hasPermission("templates:read") && auth.hasPermission("templates:update");
	const [saving, setSaving] = useState(false);
	const [templateId, setTemplateId] = useState("new");
	const [name, setName] = useState(project.project_name);
	const [description, setDescription] = useState("");

	const { data: templates } = useQuery({
		queryKey: ["templates"],
		queryFn: () => fetch<Template>({ method: "GET", url: "/templates", params: { template_type: "project", columns: "template_id,template_name" } }, auth),
		enabled: open && canReplace
	});
	const replaced = templates?.find((template) => template.template_id === templateId);
	const isNew = canCreate && !replaced;

	const save = async () => {
		setSaving(true);

		// The server stores the days and times of the dates as they are in this timezone.
		const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

		const r = isNew
			? await sendServerRequest(
					{
						url: "/templates/projects/create",
						method: "POST",
						body: {
							project_id: project.project_id,
							timezone,
							template_name: name,
							template_description: description.trim() === "" ? null : description,
							template_icon: project.project_icon,
							template_color: project.project_color
						}
					},
					auth
				)
			: await sendServerRequest(
					{
						url: `/templates/projects/${replaced?.template_id}/data`,
						method: "PUT",
						body: { project_id: project.project_id, timezone }
					},
					auth
				);

		r.match(
			() => {
				toast.success(t("templates.saved-toast"));
				queryClient.invalidateQueries({ queryKey: ["templates"] });
				onOpenChange(false);
			},
			(err) => {
				console.error(err);
				toast.error(err.message ?? t("templates.save-error-toast"));
			}
		);

		setSaving(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-132">
				<DialogHeader>
					<DialogTitle>{t("templates.save-title")}</DialogTitle>
					<DialogDescription>{t("templates.save-dialog-description")}</DialogDescription>
				</DialogHeader>

				<form
					onSubmit={(e) => {
						e.preventDefault();
						save();
					}}
				>
					<FieldGroup className="py-4">
						{canReplace && templates && templates.length > 0 && (
							<Field>
								<FieldLabel htmlFor="save_template_id">{t("templates.save-as")}</FieldLabel>
								<Select value={replaced?.template_id ?? "new"} onValueChange={setTemplateId}>
									<SelectTrigger id="save_template_id">
										{replaced ? replaced.template_name : canCreate ? t("templates.new-template") : t("templates.template-placeholder")}
									</SelectTrigger>

									<SelectContent>
										{canCreate && <SelectItem value="new">{t("templates.new-template")}</SelectItem>}
										{templates.map((template) => (
											<SelectItem key={template.template_id} value={template.template_id}>
												{template.template_name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								{replaced && <p className="text-foreground-muted text-xs">{t("templates.replace-help")}</p>}
							</Field>
						)}

						{isNew && (
							<>
								<Field>
									<FieldLabel htmlFor="template_name">{t("templates.name")}</FieldLabel>
									<Input id="template_name" value={name} onChange={(e) => setName(e.target.value)} />
								</Field>

								<Field>
									<FieldLabel htmlFor="template_description">{t("templates.description")}</FieldLabel>
									<Textarea
										id="template_description"
										value={description}
										onChange={(e) => setDescription(e.target.value)}
										placeholder={t("templates.description-placeholder")}
									/>
								</Field>
							</>
						)}
					</FieldGroup>

					<DialogFooter>
						<Button variant="outline" type="button" onClick={() => onOpenChange(false)}>
							{t("common:cancel")}
						</Button>

						<Button type="submit" disabled={isNew ? name.trim() === "" : !replaced} loading={saving}>
							{t("templates.save-button")}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
};
