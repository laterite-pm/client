// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { NotificationPreferences } from "@/components/settings/notification-preferences";

export const Route = createFileRoute("/app/settings/notifications")({
	component: RouteComponent,
	staticData: {
		crumb: "settings.notifications"
	}
});

function RouteComponent() {
	const { t } = useTranslation();
	const [footer, setFooter] = useState<HTMLElement | null>(null);

	return (
		<Card className="w-full overflow-hidden">
			<CardHeader>
				<CardTitle className="text-xl">{t("settings:notifications.title")}</CardTitle>
				<CardDescription>{t("settings:notifications.description")}</CardDescription>
			</CardHeader>

			<CardContent className="not-sm:p-0">
				<NotificationPreferences className="not-sm:rounded-none not-sm:border-0" actionsContainer={footer} />
			</CardContent>

			<CardFooter ref={setFooter} className="justify-end pt-3 sm:pt-6" />
		</Card>
	);
}
