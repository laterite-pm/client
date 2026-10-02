// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useGlobalDialog } from "@/context/dialog";
import { NotificationDelivery, NotificationToast } from "./notification-toast";
import { useSidebar } from "@/context/sidebar";
import { useNotifications } from "@/context/notifications";
import { useCallback } from "react";
import { UserPlus } from "lucide-react";

export function TaskCollaboratorAddToast({ data }: { data: NotificationDelivery }) {
	const { setTaskSheet } = useGlobalDialog();
	const { setNotificationsOpen } = useSidebar();
	const { markRead } = useNotifications();

	const clickHandler = useCallback(() => {
		setNotificationsOpen(false);
		setTaskSheet({ open: true, taskId: data.notification_associated_id });
		markRead(data.delivery_id);
	}, []);

	return (
		<NotificationToast data={data} i18nKey="tasks:collaborator-notification" icon={<UserPlus />} iconClassName="bg-success text-success-foreground" onClick={clickHandler} />
	);
}
