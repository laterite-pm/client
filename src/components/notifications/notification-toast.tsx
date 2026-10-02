// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { ReactNode, useEffect, useRef, useState } from "react";
import { formatDistanceToNowStrict } from "date-fns";
import { enUS, nl } from "date-fns/locale";
import { IconName } from "lucide-react/dynamic";
import { Trans, useTranslation } from "react-i18next";
import { toast as sonnerToast } from "sonner";
import { CommentBody } from "@/lib/common/comments/usecomments";
import { useUsers } from "@/context/users";
import { User } from "@/lib/common/server/entity-types";
import { ToastColor } from "@/lib/common/toaster";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/common/utils";

export interface NotificationChangeValue {
	status_name?: string;
	status_color?: string;
	status_icon?: string;
	priority_name?: string;
	priority_color?: string;
	priority_icon?: string;
}

export interface NotificationDelivery {
	delivery_id: string;
	delivery_read_at: string | null;
	delivery_created: string;
	notification_payload: {
		message: string;
		icon: IconName | null;
		color: ToastColor | null;
		meta?: {
			from?: NotificationChangeValue | null;
			to?: NotificationChangeValue | null;
		} | null;
	};
	notification_association_type: string;
	notification_associated_id?: string;
	notification_actor_id: string;
	comment_association_type?: string;
	comment_associated_id?: string;
	comment_body?: CommentBody;
	task_name?: string;
	task_association_associated_id?: string | null;
	invite_status?: "pending" | "accepted";
	invite_responded?: string;
}

interface NotificationToastProps {
	data: NotificationDelivery;
	i18nKey: string;
	icon: ReactNode;
	iconClassName: string;
	onClick?: () => void;
	children?: ReactNode;
	components?: Record<string, ReactNode>;
}

export function NotificationToast({ data, i18nKey, icon, iconClassName, onClick, children, components }: NotificationToastProps) {
	const { i18n } = useTranslation();
	const { getUser } = useUsers();
	const [user, setUser] = useState<User | null>(null);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		getUser(data.notification_actor_id).then(setUser);
	}, [data.notification_actor_id]);

	const open = () => {
		sonnerToast.dismiss(data.delivery_id);
		onClick?.();
	};

	// Inside a sonner toast the whole toast is clickable, not just this frame.
	useEffect(() => {
		const element = ref.current?.closest("[data-sonner-toast]");
		if (!element) return;

		element.addEventListener("click", open);
		return () => element.removeEventListener("click", open);
	}, [data, onClick]);

	return (
		<div
			ref={ref}
			data-clickable={onClick ? "" : undefined}
			onClick={() => {
				if (!ref.current?.closest("[data-sonner-toast]")) open();
			}}
			className="flex gap-3"
		>
			<div className="relative shrink-0 self-start">
				<UserAvatar className="size-10" user_id={data.notification_actor_id} first_name={user?.first_name} last_name={user?.last_name} />
				<span
					className={cn("ring-background-surface absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full ring-2 [&_svg]:size-3", iconClassName)}
				>
					{icon}
				</span>
			</div>

			<div className="flex min-w-0 flex-1 flex-col gap-1">
				<div className="flex items-baseline gap-2">
					<span className="truncate font-medium">{user ? `${user.first_name} ${user.last_name}` : ""}</span>
					<span className="text-foreground-muted shrink-0 text-xs">
						{formatDistanceToNowStrict(new Date(data.delivery_created), {
							addSuffix: true,
							locale: i18n.language.startsWith("nl") ? nl : enUS
						})}
					</span>
				</div>

				<span className="leading-snug">
					<Trans i18nKey={i18nKey} values={{ task: data.task_name }} components={{ task: <span className="font-medium" />, ...components }} />
				</span>

				{children}
			</div>
		</div>
	);
}
