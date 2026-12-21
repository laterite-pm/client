// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Link, retainSearchParams, useNavigate } from "@tanstack/react-router";
import { fetchSingle } from "@fetch";
import { AuthContext, useAuth } from "@auth";
import { Client, Project, Status, User } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { maxLength } from "@/lib/common/utils";
import Page from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Building, File, FolderOpen, Globe, LayoutTemplate, ListChecksIcon, Pin, Plus, PlusCircle, SearchX } from "lucide-react";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import SearchBar from "@/components/ui/searchbar";
import { useCallback, useMemo, useRef, useState } from "react";
import { keepPreviousData, useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import ProjectIcon from "@/components/projects/project-icon";
import { SaveTemplateDialog } from "@/components/projects/save-template-dialog";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { newPin } from "@/lib/common/pinned/new-pin";
import { lexicalToPlainText } from "@/lib/common/editor/format";
import { useGlobalDialog } from "@/context/dialog";
import { useShortcut } from "@/context/shortcuts";
import { UserAvatarGroup } from "@/components/ui/avatar-group";
import { DragOverlay, useDragDropMonitor, useDraggable } from "@dnd-kit/react";
import { Loader } from "@/components/ui/loader";

type ProjectData = Project & Client & Status & { collaborators: Pick<User, "user_id" | "first_name" | "last_name">[]; file_count?: number; open_task_count?: number };

const projectsSearch = z.object({
	s: z.string().optional()
});
type ProjectSearch = z.infer<typeof projectsSearch>;

const PAGE_SIZE = 24;

const projectsQueryOptions = (deps: ProjectSearch, authContext: AuthContext) => ({
	queryKey: ["projects", deps, authContext],
	placeholderData: keepPreviousData,
	queryFn: async ({ pageParam }: { pageParam: number }) =>
		await fetchSingle<RowWithMeta<ProjectData>>(
			{
				method: "GET",
				url: "/projects/query",
				params: {
					search: deps.s,
					columns: ["project_id", "project_name", "project_description", "project_icon", "project_color", "project_visibility"],
					order_by: "project_name",
					order: "asc",
					limit: PAGE_SIZE,
					offset: pageParam
				}
			},
			authContext
		),
	initialPageParam: 0,
	getNextPageParam: (lastPage: RowWithMeta<ProjectData> | null, _allPages: (RowWithMeta<ProjectData> | null)[], lastPageParam: number) => {
		if (!lastPage || lastPage.data.length < PAGE_SIZE) return undefined;
		return lastPageParam + PAGE_SIZE;
	}
});

export const Route = createFileRoute("/app/projects/")({
	component: RouteComponent,
	pendingComponent: () => <RouteComponent loading={true} />,
	validateSearch: projectsSearch.parse,
	loaderDeps: ({ search }) => search,
	search: {
		// Retain the search param while navigating
		// within or to this route (or it's children!)
		middlewares: [retainSearchParams(["s"])]
	}
});

interface ProjectsProps {
	loading?: boolean;
}

interface ProjectsTopBarRightProps {
	defaultSearchValue?: string;
	onSearch: (term: string) => void;
	loading: boolean;
}

const ProjectsTopBarRight: React.FC<ProjectsTopBarRightProps> = ({ defaultSearchValue, onSearch, loading }) => {
	const { hasPermission } = useAuth();
	const { t } = useTranslation("projects");
	const { openNewProjectDialog } = useGlobalDialog();
	const searchBarRef = useRef<HTMLInputElement>(null);

	useShortcut("local-search", () => {
		searchBarRef.current?.focus();
	});

	return (
		<div className="flex items-center gap-2">
			<SearchBar containerClassName="hidden lg:flex" ref={searchBarRef} defaultValue={defaultSearchValue} onSearch={onSearch} loading={loading} />

			{hasPermission("projects:create") && (
				<Button className="max-sm:gap-0" icon={Plus} onClick={openNewProjectDialog}>
					<span className="max-sm:hidden">{t("new-project")}</span>
				</Button>
			)}
		</div>
	);
};

function RouteComponent({ loading = false }: ProjectsProps) {
	const auth = useAuth();
	const { t } = useTranslation("projects");
	const navigate = useNavigate({ from: Route.fullPath });
	const params = Route.useSearch();
	const { openNewProjectDialog } = useGlobalDialog();
	const canCreateProjects = auth.hasPermission("projects:create");
	const projectsQuery = useInfiniteQuery(projectsQueryOptions(Route.useLoaderDeps(), auth));
	const projects = useMemo(() => projectsQuery.data?.pages.flatMap((page) => page?.data ?? []) ?? [], [projectsQuery.data]);
	const hasLoadedFirstPage = typeof projectsQuery.data !== "undefined";
	const loadMoreRef = useIntersectionObserver({
		onIntersect: projectsQuery.hasNextPage && !projectsQuery.isFetchingNextPage ? () => void projectsQuery.fetchNextPage() : undefined
	});

	// The drag overlay is sized and placed like the dragged card, so the preview is
	// positioned inside it at the point where the card was grabbed.
	const [grabOffset, setGrabOffset] = useState({ x: 0, y: 0 });

	useDragDropMonitor({
		onBeforeDragStart: (event) => {
			const { source, position } = event.operation;
			if (!source?.element) {
				return;
			}

			const rect = source.element.getBoundingClientRect();
			setGrabOffset({ x: position.initial.x - rect.left, y: position.initial.y - rect.top });
		}
	});

	const onSearch = useCallback(async (term: string) => {
		if (params.s !== term) {
			await navigate({
				search: () => ({ s: term }),
				replace: true
			});
		}
	}, []);

	return (
		<Page topbarRight={<ProjectsTopBarRight defaultSearchValue={params.s} onSearch={onSearch} loading={projectsQuery.isFetching} />} loading={loading}>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
				{hasLoadedFirstPage && projects.map((project) => <ProjectCard key={project.project_id} project={project} />)}

				{!hasLoadedFirstPage &&
					projectsQuery.isLoading &&
					Array.from({ length: 7 }).map((_, index) => (
						<div key={index} className="bg-card border-border/70 flex min-h-48 flex-col rounded-xl border p-4 shadow-xs">
							<div className="flex items-center gap-3">
								<div className="bg-background-elevated size-10 animate-pulse rounded-lg" />

								<div className="space-y-2">
									<div className="bg-background-elevated h-4 w-32 animate-pulse rounded" />
									<div className="bg-background-elevated h-3 w-24 animate-pulse rounded" />
								</div>
							</div>

							<div className="bg-background-elevated mt-3 h-5 w-20 animate-pulse rounded-md" />

							<div className="mt-4 space-y-2">
								<div className="bg-background-elevated h-3 w-full animate-pulse rounded" />
								<div className="bg-background-elevated h-3 w-2/3 animate-pulse rounded" />
							</div>

							<div className="border-border/50 mt-auto flex items-center justify-between border-t pt-3">
								<div className="bg-background-elevated size-7 animate-pulse rounded-full" />
								<div className="bg-background-elevated h-3 w-16 animate-pulse rounded" />
							</div>
						</div>
					))}
			</div>

			<DragOverlay disabled={(source) => source?.type !== "project"}>
				{(source) => {
					const project = projects.find((project) => project.project_id === source.id);
					if (!project) {
						return null;
					}

					return (
						<div
							className="bg-card border-border absolute flex w-fit -translate-x-3 -translate-y-1/2 items-center gap-2 rounded-md border p-1.5 pr-3 text-sm font-medium shadow-md"
							style={{ left: grabOffset.x, top: grabOffset.y }}
						>
							<ProjectIcon size="small" icon={project.project_icon} color={project.project_color} />
							<span className="max-w-56 truncate">{project.project_name}</span>
						</div>
					);
				}}
			</DragOverlay>

			{projectsQuery.hasNextPage && (
				<div ref={loadMoreRef} className="mt-10 flex h-14 items-center justify-center">
					<Loader />
				</div>
			)}

			{hasLoadedFirstPage && projects.length === 0 && (
				<div className="flex h-full items-center justify-center">
					<Empty className="min-h-64 max-w-100">
						<EmptyMedia variant="icon">{params.s ? <SearchX size={30} /> : <FolderOpen />}</EmptyMedia>

						<EmptyHeader>
							<EmptyTitle>{params.s ? t("empty.search-title") : t("empty.title")}</EmptyTitle>

							<EmptyDescription>
								{params.s ? t("empty.search-description") : canCreateProjects ? t("empty.description") : t("empty.no-permission-description")}
							</EmptyDescription>
						</EmptyHeader>

						{canCreateProjects && (
							<EmptyContent>
								<Button icon={PlusCircle} onClick={openNewProjectDialog}>
									{t("empty.create")}
								</Button>
							</EmptyContent>
						)}
					</Empty>
				</div>
			)}
		</Page>
	);
}

interface ProjectCardProps {
	project: ProjectData;
}

function ProjectCard({ project }: ProjectCardProps) {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { t } = useTranslation("projects");
	const description = maxLength(lexicalToPlainText(project.project_description), 160);
	const hasOpenTasks = typeof project.open_task_count === "number" && project.open_task_count > 0;
	const hasFiles = typeof project.file_count === "number" && project.file_count > 0;
	const canSaveTemplate = auth.hasPermission("templates:create") || (auth.hasPermission("templates:read") && auth.hasPermission("templates:update"));
	const [saveTemplateOpen, setSaveTemplateOpen] = useState(false);
	const { ref } = useDraggable({
		id: project.project_id,
		type: "project"
	});

	const createNewPin = useCallback(async () => {
		const r = await newPin("project", project.project_id, auth);

		r.match(
			(_) => {
				queryClient.invalidateQueries({ queryKey: ["sidebar-pins", "project"] });
			},
			(err) => {
				console.error(err);
			}
		);
	}, [project.project_id]);

	return (
		<>
			<ContextMenu>
				<ContextMenuTrigger asChild>
					<Link
						ref={ref}
						// dnd-kit gives a draggable without a role the role "button".
						role="link"
						to={`/app/projects/` + project.project_id}
						className="group bg-card hover:bg-background-elevated/40 border-border/70 hover:border-primary/50 focus-visible:border-primary focus-visible:ring-primary/20 relative flex min-h-48 cursor-pointer overflow-hidden rounded-xl border p-4 shadow-xs transition-all duration-200 hover:shadow-md focus-visible:ring-3 focus-visible:outline-none"
					>
						<div className="from-primary/5 pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

						<div className="relative flex h-full w-full min-w-0 flex-col">
							<div className="flex items-center gap-3">
								<div className="ring-border/60 shrink-0 rounded-xl shadow-xs ring-1">
									<ProjectIcon icon={project.project_icon} color={project.project_color} />
								</div>

								<div className="min-w-0">
									<p className="text-foreground line-clamp-2 text-base leading-tight font-semibold">{project.project_name}</p>

									{project.client_name && (
										<div className="text-foreground-muted mt-1 flex min-w-0 items-center gap-1.5">
											<Building className="size-3.5 shrink-0" />
											<p className="truncate text-sm">{project.client_name}</p>
										</div>
									)}
								</div>

								{project.project_visibility === 1 && (
									<Badge size="sm" variant="ghost" className="ml-auto self-start" title={t("new.visibility-public-description")}>
										<Globe />
										{t("new.visibility-public")}
									</Badge>
								)}
							</div>

							{project.status_name && (
								<Badge size="sm" className="mt-3 max-w-full" icon={project.status_icon} color={project.status_color}>
									<span className="truncate">{project.status_name}</span>
								</Badge>
							)}

							{description && <p className="text-foreground-muted mt-3 line-clamp-2 text-sm/relaxed">{description}</p>}

							{(project.collaborators.length > 0 || hasOpenTasks || hasFiles) && (
								<div className="border-border/50 mt-auto flex items-center justify-between gap-3 border-t pt-3">
									<div className="flex min-w-0 items-center">
										{project.collaborators.length > 0 && <UserAvatarGroup size="xs" users={project.collaborators} />}
									</div>

									<div className="text-foreground-muted flex shrink-0 items-center gap-3 text-xs tabular-nums">
										{hasOpenTasks && (
											<div className="flex items-center gap-1" title={t("card.open-tasks")}>
												<ListChecksIcon className="size-3.5" />
												{project.open_task_count}
											</div>
										)}

										{hasFiles && (
											<div className="flex items-center gap-1" title={t("card.files")}>
												<File className="size-3.5" />
												{project.file_count}
											</div>
										)}
									</div>
								</div>
							)}
						</div>
					</Link>
				</ContextMenuTrigger>

				<ContextMenuContent className="w-64">
					<ContextMenuItem onClick={createNewPin}>
						<Pin />
						{t("pin-project")}
					</ContextMenuItem>

					{canSaveTemplate && (
						<ContextMenuItem onClick={() => setSaveTemplateOpen(true)}>
							<LayoutTemplate />
							{t("templates.save-button")}
						</ContextMenuItem>
					)}
				</ContextMenuContent>
			</ContextMenu>

			{canSaveTemplate && <SaveTemplateDialog project={project} open={saveTemplateOpen} onOpenChange={setSaveTemplateOpen} />}
		</>
	);
}
