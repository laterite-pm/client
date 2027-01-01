// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { Lock, Plus, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { fetch } from "@fetch";
import { Button } from "@/components/ui/button";
import { Loader } from "@/components/ui/loader";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ProjectIcon from "@/components/projects/project-icon";
import { useGlobalDialog } from "@/context/dialog";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { CoreTemplate, Template } from "@/lib/common/server/entity-types";
import { BlankForm } from "./blank-form";
import { TemplateForm } from "./template-form";
import { ImportForm } from "./import-form";

const PAGE_SIZE = 24;

export function NewProjectDialog() {
	const auth = useAuth();
	const { t } = useTranslation("projects");
	const { newProjectDialog, closeNewProjectDialog } = useGlobalDialog();
	const [step, setStep] = useState<"start" | "blank" | "template" | "import">("start");
	const [templateId, setTemplateId] = useState<string>();

	const templatesQuery = useInfiniteQuery({
		queryKey: ["templates", "list"],
		queryFn: ({ pageParam }) =>
			fetch<Template>(
				{
					method: "GET",
					url: "/templates/projects",
					params: {
						columns: "template_id,template_name,template_description,template_icon,template_color,template_visibility",
						limit: PAGE_SIZE,
						offset: pageParam
					}
				},
				auth
			),
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => ((lastPage?.length ?? 0) < PAGE_SIZE ? undefined : lastPageParam + PAGE_SIZE),
		enabled: newProjectDialog.open && auth.hasPermission("templates:read")
	});
	const templates = templatesQuery.data?.pages.flatMap((page) => page ?? []);
	const loadMoreRef = useIntersectionObserver({
		onIntersect: templatesQuery.hasNextPage && !templatesQuery.isFetchingNextPage ? () => void templatesQuery.fetchNextPage() : undefined
	});

	const { data: coreTemplates } = useQuery({
		queryKey: ["templates", "core"],
		queryFn: () => fetch<CoreTemplate>({ method: "GET", url: "/templates/projects/core" }, auth),
		enabled: newProjectDialog.open && auth.hasPermission("templates:read"),
		staleTime: Infinity
	});

	const allTemplates: Array<CoreTemplate & { template_visibility?: 0 | 1 }> = [...(templates ?? []), ...(coreTemplates ?? [])];
	const template = allTemplates.find((template) => template.template_id === templateId);
	const isCoreTemplate = coreTemplates?.some((core) => core.template_id === templateId) ?? false;

	return (
		<Dialog open={newProjectDialog.open} onOpenChange={(open) => !open && closeNewProjectDialog()}>
			<DialogContent className="sm:max-w-132">
				<DialogHeader>
					<DialogTitle>{t("new.title")}</DialogTitle>
					<DialogDescription>{step === "start" ? t("new.start-description") : t("new.description")}</DialogDescription>
				</DialogHeader>

				{step === "start" && (
					<>
						<div className="grid max-h-[26rem] grid-cols-2 gap-3 overflow-y-auto py-4 sm:grid-cols-3">
							<button
								type="button"
								className="group hover:border-primary/50 hover:bg-background-elevated/40 focus-visible:border-primary focus-visible:ring-primary/20 flex cursor-pointer flex-col items-start gap-3 rounded-xl border p-4 text-left shadow-xs transition-all hover:shadow-md focus-visible:ring-3 focus-visible:outline-none"
								onClick={() => setStep("blank")}
							>
								<span className="text-foreground-muted group-hover:border-primary/50 group-hover:text-primary flex size-10 items-center justify-center rounded-lg border border-dashed transition-colors">
									<Plus size={20} />
								</span>
								<span className="min-w-0">
									<span className="block text-sm font-medium">{t("new.blank")}</span>
									<span className="text-foreground-muted mt-0.5 line-clamp-2 text-xs">{t("new.blank-description")}</span>
								</span>
							</button>

							{allTemplates.map((template) => (
								<button
									key={template.template_id}
									type="button"
									className="group hover:border-primary/50 hover:bg-background-elevated/40 focus-visible:border-primary focus-visible:ring-primary/20 flex cursor-pointer flex-col items-start gap-3 rounded-xl border p-4 text-left shadow-xs transition-all hover:shadow-md focus-visible:ring-3 focus-visible:outline-none"
									onClick={() => {
										setTemplateId(template.template_id);
										setStep("template");
									}}
								>
									<ProjectIcon icon={template.template_icon ?? undefined} color={template.template_color ?? undefined} />
									<span className="min-w-0">
										<span className="line-clamp-2 text-sm font-medium">
											{template.template_name}
											{template.template_visibility === 0 && (
												<Lock className="text-foreground-muted ml-1.5 inline size-3" aria-label={t("templates.visibility-private")} />
											)}
										</span>
										{template.template_description && (
											<span className="text-foreground-muted mt-0.5 line-clamp-2 text-xs">{template.template_description}</span>
										)}
									</span>
								</button>
							))}

							{templatesQuery.hasNextPage && (
								<div ref={loadMoreRef} className="col-span-full flex h-14 items-center justify-center">
									<Loader />
								</div>
							)}

							{templates?.length === 0 && coreTemplates?.length === 0 && (
								<p className="text-foreground-muted col-span-2 flex items-center rounded-xl border border-dashed p-4 text-xs">{t("templates.empty")}</p>
							)}
						</div>

						<DialogFooter className="sm:justify-between">
							<Button variant="ghost" type="button" icon={Upload} onClick={() => setStep("import")}>
								{t("new.import")}
							</Button>
							<Button variant="outline" type="button" onClick={closeNewProjectDialog}>
								{t("common:cancel")}
							</Button>
						</DialogFooter>
					</>
				)}

				{/* Stays mounted so the editor, status and icon keep what was filled in when going back. */}
				<BlankForm hidden={step !== "blank"} showStart={() => setStep("start")} />

				{step === "template" && template && <TemplateForm template={template} isCoreTemplate={isCoreTemplate} showStart={() => setStep("start")} />}

				{step === "import" && <ImportForm showStart={() => setStep("start")} />}
			</DialogContent>
		</Dialog>
	);
}
