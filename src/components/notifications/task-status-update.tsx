// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useCallback } from "react";
import { ListChecks } from "lucide-react";
import { Badge } from "../ui/badge";
import { NotificationDelivery, NotificationToast } from "./notification-toast";
import { useSidebar } from "@/context/sidebar";
import { useGlobalDialog } from "@/context/dialog";
import { useNotifications } from "@/context/notifications";

export function TaskStatusUpdateToast({ data }: { data: NotificationDelivery }) {
	const { setTaskSheet } = useGlobalDialog();
	const { setNotificationsOpen } = useSidebar();
	const { markRead } = useNotifications();

	const clickHandler = useCallback(() => {
		setNotificationsOpen(false);
		setTaskSheet({ open: true, taskId: data.notification_associated_id });
		markRead(data.delivery_id);
	}, []);

	const from = data.notification_payload.meta?.from;
	const to = data.notification_payload.meta?.to;

	return (
		<NotificationToast
			data={data}
			i18nKey={from?.status_name ? "tasks:status-update-notification" : "tasks:status-update-initial-notification"}
			icon={<ListChecks />}
			iconClassName="bg-notice text-notice-foreground"
			onClick={clickHandler}
			components={{
				...(from?.status_name ? { from: <Badge color={from.status_color}>{from.status_name}</Badge> } : {}),
				...(to?.status_name ? { to: <Badge color={to.status_color}>{to.status_name}</Badge> } : {})
			}}
		/>
	);
}
