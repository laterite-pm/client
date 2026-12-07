// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Outlet, useLoaderData, useMatches } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Menu, MenuItem, MenuSection } from "@/components/ui/menu";
import { useTranslation } from "react-i18next";
import { permissionMatch } from "@/lib/common/permission";

export const Route = createFileRoute("/app/projects/$project_id/settings")({
	component: RouteComponent,
	staticData: {
		crumb: "projects.settings"
	}
});

function RouteComponent() {
	const { t } = useTranslation();
	const { t: tBreadcrumbs } = useTranslation("breadcrumbs");
	const { project_id } = Route.useParams();
	const { permissions } = useLoaderData({ from: "/app/projects/$project_id" });
	const [menuOpen, setMenuOpen] = useState(false);
	const matches = useMatches();
	const currentCrumb = matches[matches.length - 1].staticData.crumb ?? "projects.settings";

	const menu = (
		<Menu>
			{permissionMatch(permissions?.data, ["projects:update", "projects:delete"]) && (
				<MenuSection>
					<MenuItem onClick={() => setMenuOpen(false)} to={`/app/projects/$project_id/settings/general`} params={{ project_id }} icon="settings" exactActiveMatch={false}>
						{t("common:general")}
					</MenuItem>
				</MenuSection>
			)}

			{permissionMatch(permissions?.data, ["roles:read", "projects:view-collaborators"]) && (
				<MenuSection label="Access">
					{permissionMatch(permissions?.data, ["projects:view-collaborators"]) && (
						<MenuItem
							onClick={() => setMenuOpen(false)}
							to={`/app/projects/$project_id/settings/collaborators`}
							params={{ project_id }}
							icon="users"
							exactActiveMatch={false}
						>
							{t("common:collaborators")}
						</MenuItem>
					)}
					{permissionMatch(permissions?.data, ["roles:read"]) && (
						<MenuItem
							onClick={() => setMenuOpen(false)}
							to={`/app/projects/$project_id/settings/roles`}
							params={{ project_id }}
							icon="user-shield"
							exactActiveMatch={false}
						>
							{t("common:roles")}
						</MenuItem>
					)}
				</MenuSection>
			)}

			{permissionMatch(permissions?.data, ["fields:read"]) && (
				<MenuSection label="Organisation">
					{permissionMatch(permissions?.data, ["projects:update", "projects:delete"]) && (
						<MenuItem onClick={() => setMenuOpen(false)} to={`/app/projects/$project_id/settings/fields`} params={{ project_id }} icon="tags" exactActiveMatch={false}>
							{t("common:fields")}
						</MenuItem>
					)}
				</MenuSection>
			)}
		</Menu>
	);

	return (
		<div className="relative mx-auto flex w-full max-w-6xl flex-col gap-4 pb-10 lg:flex-row lg:gap-8">
			<Popover open={menuOpen} onOpenChange={setMenuOpen}>
				<PopoverTrigger nativeButton={false} render={<Button variant="surface" className="w-full lg:hidden" contentClassName="w-full justify-between" />}>
					{tBreadcrumbs(currentCrumb)}
					<ChevronsUpDown />
				</PopoverTrigger>
				<PopoverContent align="start" className="w-(--anchor-width)">
					{menu}
				</PopoverContent>
			</Popover>

			<Card className="hidden h-max w-full lg:sticky lg:top-4 lg:block lg:w-70 lg:min-w-70">
				<CardContent className="flex flex-col items-start gap-2 pt-6">{menu}</CardContent>
			</Card>

			<Outlet />
		</div>
	);
}
