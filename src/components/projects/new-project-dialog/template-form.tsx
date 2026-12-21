// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { toast } from "sonner";
import { Lock, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { format, startOfToday } from "date-fns";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { DatePicker } from "@/components/ui/datepicker";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from "@/components/ui/alert-dialog";
import ProjectIcon from "@/components/projects/project-icon";
import { useGlobalDialog } from "@/context/dialog";
import { CoreTemplate } from "@/lib/common/server/entity-types";

interface TemplateFormProps {
	template: CoreTemplate & { template_visibility?: 0 | 1 };
	isCoreTemplate: boolean;
	showStart: () => void;
}

export const TemplateForm: React.FC<TemplateFormProps> = ({ template, isCoreTemplate, showStart }) => {
	const auth = useAuth();
	const navigate = useNavigate();
	const { t } = useTranslation("projects");
	const queryClient = useQueryClient();
	const { closeNewProjectDialog } = useGlobalDialog();
	const [projectName, setProjectName] = useState("");
	const [start, setStart] = useState<Date | undefined>(startOfToday());
	const [creating, setCreating] = useState(false);
	const [deleteOpen, setDeleteOpen] = useState(false);
	const [deleting, setDeleting] = useState(false);

	const createFromTemplate = async () => {
		if (!start) return;

		setCreating(true);

		const r = await sendServerRequest(
			{
				url: `/templates/projects/${template.template_id}/create-project`,
				method: "POST",
				body: {
					name: projectName,
					start: format(start, "yyyy-MM-dd"),
					// The server counts the days of the template in this timezone.
					timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
				}
			},
			auth
		);

		r.match(
			(r) => {
				if (r.status === 200) {
					toast.success(t("templates.created-toast"));
					navigate({ to: "/app/projects/$project_id", params: { project_id: r.data?.[0].project_id } });
					closeNewProjectDialog();
					showStart();
				}
			},
			(err) => {
				console.error(err);
				toast.error(err.message ?? t("templates.create-error-toast"));
			}
		);

		setCreating(false);
	};

	const deleteTemplate = async () => {
		setDeleting(true);

		const r = await sendServerRequest({ url: `/templates/projects/${template.template_id}`, method: "DELETE" }, auth);

		r.match(
			() => {
				toast.success(t("templates.deleted-toast"));
				queryClient.invalidateQueries({ queryKey: ["templates"] });
				setDeleteOpen(false);
				showStart();
			},
			(err) => {
				console.error(err);
				toast.error(err.message ?? t("templates.delete-error-toast"));
			}
		);

		setDeleting(false);
	};

	return (
		<>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					createFromTemplate();
				}}
			>
				<FieldGroup className="py-4">
					<div className="flex items-center gap-3 rounded-lg border p-3">
						<ProjectIcon icon={template.template_icon ?? undefined} color={template.template_color ?? undefined} className="shrink-0" />
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-medium">
								{template.template_name}
								{template.template_visibility === 0 && (
									<Lock className="text-foreground-muted ml-1.5 inline size-3" aria-label={t("templates.visibility-private")} />
								)}
							</p>
							{template.template_description && <p className="text-foreground-muted text-xs whitespace-pre-line">{template.template_description}</p>}
						</div>
						{!isCoreTemplate && auth.hasPermission("templates:delete") && (
							<Button type="button" variant="outline" size="icon" className="shrink-0" aria-label={t("templates.delete")} onClick={() => setDeleteOpen(true)}>
								<Trash2 size={16} />
							</Button>
						)}
					</div>

					<Field>
						<FieldLabel htmlFor="template_project_name">{t("new.project-name")}</FieldLabel>
						<Input id="template_project_name" value={projectName} onChange={(e) => setProjectName(e.target.value)} placeholder={t("new.project-name-placeholder")} />
					</Field>

					<Field>
						<FieldLabel>{t("templates.start-date")}</FieldLabel>
						<DatePicker defaultValue={start} onSelect={setStart} />
						<p className="text-foreground-muted text-xs">{t("templates.start-date-help")}</p>
					</Field>
				</FieldGroup>

				<DialogFooter>
					<Button variant="outline" type="button" onClick={showStart}>
						{t("new.back")}
					</Button>
					<Button type="submit" disabled={!start || projectName.trim() === ""} loading={creating}>
						{t("templates.create-project")}
					</Button>
				</DialogFooter>
			</form>

			<AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("templates.delete-confirm-title", { name: template.template_name })}</AlertDialogTitle>
						<AlertDialogDescription>{t("templates.delete-confirm-description")}</AlertDialogDescription>
					</AlertDialogHeader>

					<AlertDialogFooter>
						<AlertDialogCancel>{t("common:cancel")}</AlertDialogCancel>
						<AlertDialogAction variant="destructive" onClick={deleteTemplate} disabled={deleting} loading={deleting}>
							{t("templates.delete")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
};
