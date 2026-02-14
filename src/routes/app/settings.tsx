// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Outlet, useMatches } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import Page from "@/components/layout/page";
import { useTranslation } from "react-i18next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Menu, MenuItem, MenuSection } from "@/components/ui/menu";
import { useAuth } from "@auth";

export const Route = createFileRoute("/app/settings")({
	component: RouteComponent,
	staticData: {
		crumb: "settings.settings"
	}
});

function RouteComponent() {
	const { t } = useTranslation("common");
	const { t: tBreadcrumbs } = useTranslation("breadcrumbs");
	const { hasPermission } = useAuth();
	const [menuOpen, setMenuOpen] = useState(false);
	const matches = useMatches();
	const currentCrumb = matches[matches.length - 1].staticData.crumb ?? "settings.settings";

	const menu = (
		<Menu>
			<MenuSection>
				<MenuItem onClick={() => setMenuOpen(false)} to="/app/settings/appearance" icon="palette">
					{t("appearance")}
				</MenuItem>

				<MenuItem onClick={() => setMenuOpen(false)} to="/app/settings/profile" icon="user">
					{t("profile")}
				</MenuItem>

				<MenuItem onClick={() => setMenuOpen(false)} to="/app/settings/notifications" icon="bell">
					{t("notifications")}
				</MenuItem>
			</MenuSection>

			{hasPermission(["users:read", "roles:read"]) && (
				<MenuSection label={t("team")}>
					{hasPermission("users:read") && (
						<MenuItem onClick={() => setMenuOpen(false)} to="/app/settings/users" icon="users">
							{t("users")}
						</MenuItem>
					)}

					{hasPermission("roles:read") && (
						<MenuItem onClick={() => setMenuOpen(false)} to="/app/settings/roles" icon="user-shield">
							{t("roles")}
						</MenuItem>
					)}
				</MenuSection>
			)}

			{hasPermission("settings:update-organisation") && (
				<MenuSection label={t("organisation")}>
					<MenuItem onClick={() => setMenuOpen(false)} to="/app/settings/organisation" icon="building-2">
						{t("organisation")}
					</MenuItem>
				</MenuSection>
			)}
		</Menu>
	);

	return (
		<Page>
			<div className="relative mx-auto flex w-full max-w-6xl flex-col gap-4 lg:flex-row lg:gap-8">
				<Popover open={menuOpen} onOpenChange={setMenuOpen}>
					<PopoverTrigger nativeButton={false} render={<Button variant="surface" className="w-full lg:hidden" contentClassName="w-full justify-between" />}>
						{tBreadcrumbs(currentCrumb)}
						<ChevronsUpDown />
					</PopoverTrigger>
					<PopoverContent align="start" className="w-(--anchor-width)">
						{menu}
					</PopoverContent>
				</Popover>

				<Card className="hidden h-max w-full lg:sticky lg:top-0 lg:block lg:w-70 lg:min-w-70">
					<CardContent className="flex flex-col items-start gap-2 pt-6">{menu}</CardContent>
				</Card>

				<Outlet />
			</div>
		</Page>
	);
}
