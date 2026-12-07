// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, useLoaderData, useNavigate } from "@tanstack/react-router";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ColorPicker } from "@/components/ui/color-picker";
import { IconSelector } from "@/components/ui/icon-select";
import { RadioCardGroup, RadioCardGroupItem } from "@/components/ui/radio";
import Editor from "@/components/editor";
import { SettingsRow, SettingsSection } from "@/components/settings/section";
import { Project, UserPermission } from "@/lib/common/server/entity-types";
import { permissionMatch } from "@/lib/common/permission";
import { useAuth } from "@auth";
import { fetchSingle, sendServerRequest } from "@fetch";
import { formatBytes } from "@/lib/common/files";
import { IconName } from "lucide-react/dynamic";
import { Trans, useTranslation } from "react-i18next";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast as sonnerToast } from "sonner";
import { toast } from "@/lib/common/toaster";
import { useConfig } from "@/lib/common/config";
import { projectQueryOptions } from "@/routes/app/projects/$project_id";

type ProjectDeleteSummary = {
	open_tasks: number;
	done_tasks: number;
	collaborators: number;
	files: number;
	storage_size: number;
	planner_events: number;
};

export const Route = createFileRoute("/app/projects/$project_id/settings/general")({
	component: RouteComponent,
	staticData: {
		crumb: "projects.general"
	}
});

function RouteComponent() {
	const { t } = useTranslation("projects");
	const auth = useAuth();
	const config = useConfig();
	const { project_id } = Route.useParams();
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const { permissions } = useLoaderData({ from: "/app/projects/$project_id" }) as { permissions: { data: UserPermission[] } | null };
	const { data: project } = useSuspenseQuery(projectQueryOptions(project_id, auth)) as { data: Project };
	const canArchive = permissionMatch(permissions?.data, "projects:update");
	const canDelete = permissionMatch(permissions?.data, "projects:delete");
	const [archiveDialogOpen, setArchiveDialogOpen] = useState(false);
	const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
	const [deleteConfirmName, setDeleteConfirmName] = useState("");

	const initialIcon = project.project_icon;
	const initialDescription = project.project_description ? JSON.stringify(project.project_description) : "";

	const [name, setName] = useState(project.project_name ?? "");
	const [description, setDescription] = useState(initialDescription);
	const [color, setColor] = useState(project.project_color ?? "#3B82F6");
	const [visibility, setVisibility] = useState(project.project_visibility ?? 0);
	const [icon, setIcon] = useState<IconName | null>(initialIcon ?? null);

	const update = useMutation({
		mutationFn: async (data: Partial<Project>) => {
			const response = await sendServerRequest<{ project_id: string }, [], Partial<Project>>(
				{
					url: `/projects/${project_id}/update`,
					method: "PUT",
					body: data
				},
				auth
			);
			return response.match(
				(res) => res,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["project", project_id] });
		},
		onError: (err: Error) => {
			console.error(err);
			sonnerToast.error(err.message ?? t("new.error-toast"));
		}
	});

	const archive = useMutation({
		mutationFn: async () => {
			const response = await sendServerRequest({ url: `/projects/${project_id}/archive`, method: "PATCH" }, auth);
			return response.match(
				(res) => res,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["project", project_id] });
			queryClient.invalidateQueries({ queryKey: ["projects"] });
			sonnerToast.success(t("danger-zone.archived-toast"));
			setArchiveDialogOpen(false);
		},
		onError: (err: Error) => {
			sonnerToast.error(err.message ?? t("new.error-toast"));
		}
	});

	const restore = useMutation({
		mutationFn: async () => {
			const response = await sendServerRequest({ url: `/projects/${project_id}/restore`, method: "PATCH" }, auth);
			return response.match(
				(res) => res,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["project", project_id] });
			queryClient.invalidateQueries({ queryKey: ["projects"] });
			toast({ message: t("danger-zone.restored-toast") });
		},
		onError: (err: Error) => {
			sonnerToast.error(err.message ?? t("new.error-toast"));
		}
	});

	const trash = useMutation({
		mutationFn: async () => {
			const response = await sendServerRequest({ url: `/projects/${project_id}/trash`, method: "PATCH" }, auth);
			return response.match(
				(res) => res,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["project", project_id] });
			queryClient.invalidateQueries({ queryKey: ["projects"] });
			setDeleteDialogOpen(false);
			navigate({ to: "/app/projects" });
			toast({
				message: t("danger-zone.trashed-toast"),
				action: {
					label: t("common:restore"),
					onClick: () => restore.mutate()
				}
			});
		},
		onError: (err: Error) => {
			sonnerToast.error(err.message ?? t("new.error-toast"));
		}
	});

	const { data: deleteSummary } = useQuery({
		queryKey: ["project", project_id, "delete-summary"],
		queryFn: () => fetchSingle<ProjectDeleteSummary>({ method: "GET", url: `/projects/${project_id}/delete-summary` }, auth),
		enabled: deleteDialogOpen
	});

	function handleSave() {
		const changes: Partial<Project> = {};
		if (name !== (project.project_name ?? "")) changes.project_name = name;
		if (description !== initialDescription) changes.project_description = description;
		if (color !== (project.project_color ?? "#3B82F6")) changes.project_color = color;
		if (visibility !== (project.project_visibility ?? 0)) changes.project_visibility = visibility;
		if (icon !== initialIcon && icon !== null) changes.project_icon = icon;

		if (Object.keys(changes).length === 0) return;

		update.mutate(changes, {
			onSuccess: () => {
				sonnerToast.success(t("general.saved-toast"));
			}
		});
	}

	return (
		<div className="flex w-full flex-col gap-8">
			{permissionMatch(permissions?.data, "projects:update") && (
				<Card className="w-full">
					<CardHeader>
						<CardTitle>{t("common:general")}</CardTitle>
					</CardHeader>

					<CardContent>
						<SettingsSection>
							<SettingsRow title={t("new.project-name")}>
								<Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("new.project-name-placeholder")} className="max-w-md" />
							</SettingsRow>

							<SettingsRow title={t("new.description")} orientation="vertical">
								<Editor
									initialContent={description || undefined}
									placeholder={t("new.description-placeholder") + "..."}
									onChange={(v) => setDescription(JSON.stringify(v))}
								/>
							</SettingsRow>

							{config.projects?.allow_public_projects && (
								<SettingsRow title={t("new.project-visibility")} orientation="vertical">
									<RadioCardGroup value={visibility.toString()} onValueChange={(value) => setVisibility(value === "1" ? 1 : 0)} className="grid grid-cols-2">
										<RadioCardGroupItem id="private" value="0" title={t("new.visibility-private")} description={t("new.visibility-private-description")} />
										<RadioCardGroupItem id="public" value="1" title={t("new.visibility-public")} description={t("new.visibility-public-description")} />
									</RadioCardGroup>
								</SettingsRow>
							)}

							<SettingsRow title={t("new.accent-color")}>
								<ColorPicker value={color} onChange={setColor} />
							</SettingsRow>

							<SettingsRow title={t("new.icon")}>
								<IconSelector onSelect={setIcon} />
							</SettingsRow>
						</SettingsSection>
					</CardContent>

					<CardFooter>
						<Button onClick={handleSave} disabled={update.isPending}>
							{t("common:save")}
						</Button>
					</CardFooter>
				</Card>
			)}

			{(canArchive || canDelete) && (
				<Card className="border-danger relative w-full overflow-hidden">
					<CardHeader>
						<CardTitle className="text-danger">{t("danger-zone.title")}</CardTitle>
					</CardHeader>

					{project.project_trashed && (
						<div className="bg-background/60 absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 backdrop-blur">
							<p className="text-xl font-bold">{t("trashed-alert-title")}</p>
							<p className="text-foreground-muted">{t("trashed-actions-unavailable")}</p>

							{canDelete && (
								<Button variant="danger-outline" className="mt-4" loading={restore.isPending} disabled={restore.isPending} onClick={() => restore.mutate()}>
									{t("common:restore")}
								</Button>
							)}
						</div>
					)}

					<CardContent className="space-y-6">
						{canArchive && (
							<div className="flex items-start justify-between gap-4">
								<div>
									<p className="font-medium">{t("danger-zone.archive-title")}</p>
									<p className="text-muted text-sm">{t("danger-zone.archive-description")}</p>
								</div>
								<AlertDialog open={archiveDialogOpen} onOpenChange={setArchiveDialogOpen}>
									<AlertDialogTrigger render={<Button variant="outline" />}>{t("danger-zone.archive-button")}</AlertDialogTrigger>

									<AlertDialogContent>
										<AlertDialogHeader>
											<AlertDialogTitle>{t("danger-zone.archive-confirm-title")}</AlertDialogTitle>
											<AlertDialogDescription>{t("danger-zone.archive-confirm-description")}</AlertDialogDescription>
										</AlertDialogHeader>

										<AlertDialogFooter>
											<AlertDialogCancel>{t("common:cancel")}</AlertDialogCancel>
											<AlertDialogAction variant="destructive" onClick={() => archive.mutate()} disabled={archive.isPending} loading={archive.isPending}>
												{t("danger-zone.archive-button")}
											</AlertDialogAction>
										</AlertDialogFooter>
									</AlertDialogContent>
								</AlertDialog>
							</div>
						)}

						{canDelete && (
							<div className="flex items-start justify-between gap-4">
								<div>
									<p className="font-medium">{t("danger-zone.delete-title")}</p>
									<p className="text-muted text-sm">{t("danger-zone.delete-description", { retentionDays: config.projects?.trash_retention_days ?? 30 })}</p>
								</div>
								<AlertDialog
									open={deleteDialogOpen}
									onOpenChange={(open) => {
										setDeleteDialogOpen(open);
										if (!open) setDeleteConfirmName("");
									}}
								>
									<AlertDialogTrigger render={<Button variant="destructive" />}>{t("danger-zone.delete-button")}</AlertDialogTrigger>

									<AlertDialogContent>
										<AlertDialogHeader>
											<AlertDialogTitle>{t("danger-zone.delete-confirm-title", { name: project.project_name })}</AlertDialogTitle>
											<AlertDialogDescription>
												{t("danger-zone.delete-confirm-description", { retentionDays: config.projects?.trash_retention_days ?? 30 })}
											</AlertDialogDescription>
										</AlertDialogHeader>

										<dl className="divide-border divide-y text-sm">
											<div className="flex gap-6 py-2">
												<dt className="text-foreground-muted w-32 shrink-0">{t("danger-zone.delete-confirm-tasks")}</dt>
												<dd>
													{deleteSummary &&
														t("danger-zone.delete-confirm-tasks-value", { open: deleteSummary.open_tasks, done: deleteSummary.done_tasks })}
												</dd>
											</div>
											<div className="flex gap-6 py-2">
												<dt className="text-foreground-muted w-32 shrink-0">{t("danger-zone.delete-confirm-collaborators")}</dt>
												<dd>{deleteSummary && t("danger-zone.delete-confirm-collaborators-value", { count: deleteSummary.collaborators })}</dd>
											</div>
											<div className="flex gap-6 py-2">
												<dt className="text-foreground-muted w-32 shrink-0">{t("danger-zone.delete-confirm-files")}</dt>
												<dd>
													{deleteSummary &&
														t("danger-zone.delete-confirm-files-value", { count: deleteSummary.files, size: formatBytes(deleteSummary.storage_size) })}
												</dd>
											</div>
											<div className="flex gap-6 py-2">
												<dt className="text-foreground-muted w-32 shrink-0">{t("danger-zone.delete-confirm-events")}</dt>
												<dd>{deleteSummary && t("danger-zone.delete-confirm-events-value", { count: deleteSummary.planner_events })}</dd>
											</div>
										</dl>

										<div className="flex flex-col gap-2">
											<Label htmlFor="delete-confirm-name">
												<Trans
													ns="projects"
													i18nKey="danger-zone.delete-confirm-type-name"
													values={{ name: project.project_name }}
													components={{ name: <span className="font-bold" /> }}
												/>
											</Label>
											<Input id="delete-confirm-name" value={deleteConfirmName} onChange={(e) => setDeleteConfirmName(e.target.value)} autoComplete="off" />
											<p className="text-foreground-muted text-xs">{t("danger-zone.delete-confirm-type-name-hint")}</p>
										</div>

										<AlertDialogFooter>
											<AlertDialogCancel>{t("common:cancel")}</AlertDialogCancel>
											<AlertDialogAction
												variant="destructive"
												disabled={deleteConfirmName !== project.project_name || trash.isPending}
												loading={trash.isPending}
												onClick={() => trash.mutate()}
											>
												{t("danger-zone.delete-confirm-button")}
											</AlertDialogAction>
										</AlertDialogFooter>
									</AlertDialogContent>
								</AlertDialog>
							</div>
						)}
					</CardContent>
				</Card>
			)}
		</div>
	);
}
