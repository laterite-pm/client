// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Outlet, useLocation, useNavigate, useParams } from "@tanstack/react-router";
import Page from "@/components/layout/page";
import { Client, Project } from "@/lib/common/server/entity-types";
import { fetchSingle, sendServerRequest } from "@fetch";
import { AuthContext } from "@/lib/common/auth";
import { mePermissionsQueryOptions, permissionMatch, visiblePages } from "@/lib/common/permission";
import { useAuth } from "@auth";
import DotPatternBackground from "@/components/layout/dot-pattern";
import ProjectIcon from "@/components/projects/project-icon";
import { StatusSelect } from "@/components/ui/status-select";
import { useProject } from "@/lib/common/projects/useproject";
import { useState } from "react";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { AlertCircle, BellDot, LayoutTemplate, Link, Pin, PinOff } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SaveTemplateDialog } from "@/components/projects/save-template-dialog";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { NotificationPreferencesDialog } from "@/components/settings/notification-preferences";
import { CreatePageButton, addablePageTypes } from "@/components/pages/create-page-button";
import { PageTabs } from "@/components/pages/page-tabs";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useConfig } from "@/lib/common/config";
import { formatDate } from "@/lib/common/dates";
import { toast as sonnerToast } from "sonner";
import { toast } from "@/lib/common/toaster";
import { useSidebar } from "@/context/sidebar";
import { newPin } from "@/lib/common/pinned/new-pin";
import { deletePin } from "@/lib/common/pinned/delete-pin";
import { copySharableTaskLink } from "@/lib/common/tasks/share";

export const projectQueryOptions = (projectId: string, auth: AuthContext) => {
	return queryOptions({
		queryKey: ["project", projectId],
		// placeholderData: keepPreviousData,
		queryFn: async () =>
			await fetchSingle<Project, [Client]>(
				{
					method: "GET",
					url: `/projects/${projectId}/query`,
					params: {
						columns: [
							"project_id",
							"project_name",
							"project_description",
							"project_description_title",
							"project_color",
							"project_icon",
							"project_status",
							"project_archived",
							"project_trashed"
						],
						include_pages: true
					}
				},
				auth
			)
	});
};

export const Route = createFileRoute("/app/projects/$project_id")({
	component: RouteComponent,
	loader: async ({ params, context }) => {
		const [project, permissions] = await Promise.all([
			context.queryClient.query({ ...projectQueryOptions(params.project_id, context.auth), staleTime: "static" }),
			context.queryClient.query({ ...mePermissionsQueryOptions(params.project_id, context.auth), staleTime: "static" })
		]);
		return { project, permissions };
	},
	staticData: {
		crumb: "project.project_name"
	}
});

function RouteComponent() {
	const auth = useAuth();
	const config = useConfig();
	const { t, i18n } = useTranslation("projects");
	const queryClient = useQueryClient();
	const { project_id } = Route.useParams();
	const navigate = useNavigate({ from: Route.fullPath });
	const { update } = useProject(project_id);
	const { data: project } = useSuspenseQuery(projectQueryOptions(project_id, auth));
	const { data: permissions } = useSuspenseQuery(mePermissionsQueryOptions(project_id, auth));
	const { pathname } = useLocation();
	const { page_id } = useParams({ strict: false });
	const activePage = project?.pages?.find((page) => page.page_id === page_id);
	const isSettings = pathname.includes("/settings");
	const canSaveTemplate = auth.hasPermission("templates:create") || (auth.hasPermission("templates:read") && auth.hasPermission("templates:update"));
	const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
	const { pins } = useSidebar();
	const pin = pins?.find((pin) => pin.pin_associated_id === project_id);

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

	if (!project) return null;

	const topbarRight = (
		<div className="flex items-center gap-2">
			<NotificationPreferencesDialog
				scope={["project", "task"]}
				associatedId={project_id}
				disabledMessage={project.project_archived ? t("archived-notifications-disabled") : undefined}
				trigger={<Button size="icon-sm" variant="outline" icon={BellDot} aria-label={t("settings:notifications.scoped.project.title")} />}
			/>

			{permissionMatch(permissions?.data, ["projects:update", "projects:delete", "roles:read", "projects:view-collaborators", "fields:read"]) && (
				<Button
					icon="cog"
					size="sm"
					variant="outline"
					className={cn(isSettings && "ring-primary ring-offset-background ring-2 ring-offset-1")}
					onClick={() =>
						navigate({
							to: "/app/projects/$project_id/settings/general",
							params: { project_id }
						})
					}
				>
					{t("manage", { ns: "common" })}
				</Button>
			)}

			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button size="icon-sm" variant="ghost" icon="ellipsis-vertical" aria-label={t("more-actions")} />
				</DropdownMenuTrigger>

				<DropdownMenuContent align="end" className="w-56">
					{pin ? (
						<DropdownMenuItem
							onClick={async () => {
								const r = await deletePin(pin.pin_id, auth);

								r.match(
									() => {
										queryClient.invalidateQueries({ queryKey: ["sidebar-pins", "project"] });
									},
									(err) => {
										console.error(err);
									}
								);
							}}
						>
							<PinOff />
							{t("sidebar:unpin-project")}
						</DropdownMenuItem>
					) : (
						<DropdownMenuItem
							onClick={async () => {
								const r = await newPin("project", project_id, auth);

								r.match(
									() => {
										queryClient.invalidateQueries({ queryKey: ["sidebar-pins", "project"] });
									},
									(err) => {
										console.error(err);
									}
								);
							}}
						>
							<Pin />
							{t("pin-project")}
						</DropdownMenuItem>
					)}

					<DropdownMenuItem onClick={() => copySharableTaskLink(`${window.location.origin}/app/projects/${project_id}`)}>
						<Link />
						{t("tasks:copy-link")}
					</DropdownMenuItem>

					{canSaveTemplate && (
						<>
							<DropdownMenuSeparator />

							<DropdownMenuItem onClick={() => setSaveTemplateOpen(true)}>
								<LayoutTemplate />
								{t("templates.save-button")}
							</DropdownMenuItem>
						</>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);

	return (
		<Page className="flex flex-col overflow-hidden" defaultPadding={false} topbarRight={topbarRight}>
			<div className="border-b pr-[calc(1.25rem+env(safe-area-inset-right))] pl-[calc(1.25rem+env(safe-area-inset-left))] md:pr-[calc(2.5rem+env(safe-area-inset-right))] md:pl-[calc(2.5rem+env(safe-area-inset-left))]">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-4 pt-4">
						<ProjectIcon icon={project.project_icon} color={project.project_color} />

						<p className="text-lg font-medium sm:text-2xl">{project.project_name}</p>

						{project.project_trashed ? (
							<Badge variant="danger" icon="trash-2">
								{t("trashed")}
							</Badge>
						) : (
							project.project_archived && (
								<Badge variant="warning" icon="archive">
									{t("archived")}
								</Badge>
							)
						)}

						<StatusSelect
							defaultSelected={project.project_status}
							className="col-span-2"
							onChange={(s) => update.mutate({ project_status: s.status_id })}
							type="project"
						/>
					</div>
				</div>

				<div className="mt-4 mb-2 flex items-center justify-start gap-2">
					{project.pages?.length ? (
						<>
							<PageTabs
								associationType="project"
								associatedId={project_id}
								pagesQueryKey={["project", project_id]}
								pages={visiblePages(project.pages, permissions?.data)}
								activePageId={activePage?.page_id ?? null}
								canUpdate={permissionMatch(permissions?.data, "projects:update-pages")}
								canDelete={permissionMatch(permissions?.data, "projects:delete-pages")}
							/>

							{permissionMatch(permissions?.data, "projects:create-pages") && (
								<CreatePageButton
									associationType="project"
									associatedId={project_id}
									pagesQueryKey={["project", project_id]}
									types={addablePageTypes(permissions?.data)}
								/>
							)}
						</>
					) : null}
				</div>
			</div>

			<div className="relative min-h-0 flex-1 overflow-auto pb-[env(safe-area-inset-bottom)]">
				{activePage?.page_type === "task-board" && <DotPatternBackground />}

				<div className={cn("flex h-full w-auto flex-col gap-4", (!activePage || activePage.page_type === "project-overview") && "px-5 py-4 md:px-10")}>
					{project.project_trashed && (
						<Alert variant="danger">
							<AlertCircle />
							<AlertTitle>{t("trashed-alert-title")}</AlertTitle>
							<AlertDescription>
								{t("trashed-alert-description", {
									date: formatDate(project.project_trashed, null, { addDays: config.projects?.trash_retention_days, language: i18n.language })
								})}
							</AlertDescription>

							{permissionMatch(permissions?.data, "projects:delete") && (
								<AlertAction>
									<Button size="sm" variant="danger-outline" loading={restore.isPending} disabled={restore.isPending} onClick={() => restore.mutate()}>
										{t("common:restore")}
									</Button>
								</AlertAction>
							)}
						</Alert>
					)}

					<Outlet />
				</div>
			</div>

			{canSaveTemplate && <SaveTemplateDialog project={project} open={saveTemplateOpen} onOpenChange={setSaveTemplateOpen} />}
		</Page>
	);
}
