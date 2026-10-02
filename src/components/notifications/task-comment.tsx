// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useGlobalDialog } from "@/context/dialog";
import { lexicalToPlainText } from "@/lib/common/editor/format";
import { maxLength } from "@/lib/common/utils";
import { NotificationDelivery, NotificationToast } from "./notification-toast";
import { useSidebar } from "@/context/sidebar";
import { ReactNode, useCallback } from "react";
import { AtSign, MessageSquare } from "lucide-react";
import { useNotifications } from "@/context/notifications";

export function TaskCommentToast({ data }: { data: NotificationDelivery }) {
	return <CommentToast data={data} i18nKey="comments:notification" icon={<MessageSquare />} iconClassName="bg-primary text-primary-foreground" />;
}

export function TaskCommentMentionToast({ data }: { data: NotificationDelivery }) {
	return <CommentToast data={data} i18nKey="comments:mention-notification" icon={<AtSign />} iconClassName="bg-info text-info-foreground" />;
}

function CommentToast({ data, i18nKey, icon, iconClassName }: { data: NotificationDelivery; i18nKey: string; icon: ReactNode; iconClassName: string }) {
	const { setNotificationsOpen } = useSidebar();
	const { setTaskSheet } = useGlobalDialog();
	const { markRead } = useNotifications();

	const clickHandler = useCallback(() => {
		setNotificationsOpen(false);
		setTaskSheet({ open: true, taskId: data.comment_associated_id });
		markRead(data.delivery_id);
	}, []);

	return (
		<NotificationToast data={data} i18nKey={i18nKey} icon={icon} iconClassName={iconClassName} onClick={clickHandler}>
			<p className="text-foreground-muted line-clamp-2">{maxLength(lexicalToPlainText(data.comment_body), 120)}</p>
		</NotificationToast>
	);
}
