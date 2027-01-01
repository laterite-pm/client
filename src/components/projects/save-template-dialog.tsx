// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Loader } from "@/components/ui/loader";
import { Input } from "@/components/ui/input";
import { RadioCardGroup, RadioCardGroupItem } from "@/components/ui/radio";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ColorPicker } from "@/components/ui/color-picker";
import { IconSelector } from "@/components/ui/icon-select";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { Project, Template } from "@/lib/common/server/entity-types";

const PAGE_SIZE = 24;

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
	const [icon, setIcon] = useState(project.project_icon);
	const [color, setColor] = useState(project.project_color);
	const [visibility, setVisibility] = useState<0 | 1>(0);

	const templatesQuery = useInfiniteQuery({
		queryKey: ["templates", "names"],
		queryFn: ({ pageParam }) =>
			fetch<Template>(
				{ method: "GET", url: "/templates/projects", params: { columns: "template_id,template_name", limit: PAGE_SIZE, offset: pageParam } },
				auth
			),
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => ((lastPage?.length ?? 0) < PAGE_SIZE ? undefined : lastPageParam + PAGE_SIZE),
		enabled: open && canReplace
	});
	const templates = templatesQuery.data?.pages.flatMap((page) => page ?? []);
	const loadMoreRef = useIntersectionObserver({
		onIntersect: templatesQuery.hasNextPage && !templatesQuery.isFetchingNextPage ? () => void templatesQuery.fetchNextPage() : undefined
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
							template_icon: icon,
							template_color: color,
							template_visibility: visibility
						}
					},
					auth
				)
			: await sendServerRequest(
					{
						url: `/templates/projects/${replaced?.template_id}/replace`,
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
										{templatesQuery.hasNextPage && (
											<div ref={loadMoreRef} className="flex h-10 items-center justify-center">
												<Loader />
											</div>
										)}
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

								<div className="flex gap-4">
									<Field>
										<FieldLabel>{t("new.accent-color")}</FieldLabel>
										<ColorPicker value={color} onChange={setColor} />
									</Field>

									<Field>
										<FieldLabel>{t("new.icon")}</FieldLabel>
										<IconSelector value={icon} onSelect={setIcon} />
									</Field>
								</div>

								<Field>
									<FieldLabel>{t("templates.visibility")}</FieldLabel>
									<RadioCardGroup value={`${visibility}`} onValueChange={(value) => setVisibility(value === "1" ? 1 : 0)} className="grid grid-cols-2">
										<RadioCardGroupItem
											id="template_private"
											value="0"
											title={t("templates.visibility-private")}
											description={t("templates.visibility-private-description")}
										/>

										<RadioCardGroupItem
											id="template_public"
											value="1"
											title={t("templates.visibility-public")}
											description={t("templates.visibility-public-description")}
										/>
									</RadioCardGroup>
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
