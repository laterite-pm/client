// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FolderKanban } from "lucide-react";
import { NotificationDelivery, NotificationToast } from "./notification-toast";
import { Button } from "../ui/button";
import { formatDate } from "@/lib/common/dates";
import { useSidebar } from "@/context/sidebar";
import { useNotifications } from "@/context/notifications";
import { useCallback } from "react";

export function ProjectInviteToast({ data }: { data: NotificationDelivery }) {
	const { t, i18n } = useTranslation("projects");
	const navigate = useNavigate();
	const { setNotificationsOpen } = useSidebar();
	const { markRead } = useNotifications();

	const acceptHandler = useCallback(() => {
		setNotificationsOpen(false);
		markRead(data.delivery_id);

		if (!data.notification_associated_id) return;

		navigate({
			to: "/invite/$invite_id",
			params: { invite_id: data.notification_associated_id }
		});
	}, []);

	return (
		<NotificationToast data={data} i18nKey="projects:invite-notification" icon={<FolderKanban />} iconClassName="bg-success text-success-foreground">
			<div className="mt-1 flex items-center gap-2">
				{data?.invite_status === "accepted" ? (
					<>
						{data?.invite_responded ? (
							<span className="text-foreground-muted text-xs">
								{t("invite-notification-joined-on", { date: formatDate(data.invite_responded, null, { language: i18n.language }) })}
							</span>
						) : (
							<span className="text-foreground-muted text-xs">{t("invite-notification-joined")}</span>
						)}
					</>
				) : (
					<>
						<Button size="sm" variant="outline" onClick={() => markRead(data.delivery_id)}>
							{t("invite-notification-ignore")}
						</Button>

						<Button size="sm" onClick={acceptHandler}>
							{t("invite-notification-accept")}
						</Button>
					</>
				)}
			</div>
		</NotificationToast>
	);
}
