// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useCallback } from "react";
import { Flag } from "lucide-react";
import { Badge } from "../ui/badge";
import { NotificationDelivery, NotificationToast } from "./notification-toast";
import { useSidebar } from "@/context/sidebar";
import { useGlobalDialog } from "@/context/dialog";
import { useNotifications } from "@/context/notifications";

export function TaskPriorityUpdateToast({ data }: { data: NotificationDelivery }) {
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
			i18nKey={from?.priority_name ? "tasks:priority-update-notification" : "tasks:priority-update-initial-notification"}
			icon={<Flag />}
			iconClassName="bg-warning text-warning-foreground"
			onClick={clickHandler}
			components={{
				...(from?.priority_name ? { from: <Badge color={from.priority_color}>{from.priority_name}</Badge> } : {}),
				...(to?.priority_name ? { to: <Badge color={to.priority_color}>{to.priority_name}</Badge> } : {})
			}}
		/>
	);
}
