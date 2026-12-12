// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { DynamicIcon } from "lucide-react/dynamic";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { notificationToast, useNotifications } from "@/context/notifications";
import { useSidebar } from "@/context/sidebar";
import { Loader } from "@/components/ui/loader";

const SidebarNotifications = () => {
	const { t } = useTranslation("sidebar");
	const { notifications, unreadCount, fetchNextPage, hasNextPage, isFetchingNextPage } = useNotifications();
	const { open, notificationsOpen, setNotificationsOpen } = useSidebar();

	const [filter, setFilter] = useState<"all" | "unread">("all");

	const visible = filter === "unread" ? notifications.filter((notification) => notification.delivery_read_at === null) : notifications;
	// The unread filter runs on loaded pages, so keep loading until every unread notification is in.
	const hasMore = hasNextPage && (filter === "all" || visible.length < unreadCount);

	const loadMoreRef = useIntersectionObserver({
		onIntersect: hasMore && !isFetchingNextPage ? () => void fetchNextPage() : undefined
	});

	return (
		<Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
			<PopoverTrigger
				className={cn(
					"text-sidebar-foreground hover:bg-sidebar-highlight relative flex h-8 cursor-pointer items-center justify-between gap-8 overflow-hidden rounded-md p-1.5 transition-all",
					open ? "w-full" : "w-8",
					notificationsOpen && "bg-sidebar-highlight"
				)}
			>
				<Bell size={18} />
				{!open && unreadCount > 0 && (
					<span className="bg-danger text-danger-light absolute top-0.5 left-3 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium">
						{unreadCount}
					</span>
				)}
				<span className={cn("absolute left-8 text-sm font-medium", open ? "opacity-100" : "opacity-0")}>{t("notifications")}</span>

				{open && unreadCount > 0 && (
					<span className="bg-danger text-danger-light flex h-4 min-w-4 items-center justify-center rounded-full px-2 text-[10px] font-medium">{unreadCount}</span>
				)}
			</PopoverTrigger>

			<PopoverContent side="right" align="end" className="w-[min(26rem,calc(100vw-1rem))] gap-0 p-0">
				<div className="flex items-center justify-between px-4 py-3">
					<span className="text-base font-medium">{t("notifications")}</span>

					<Tabs value={filter} onValueChange={setFilter}>
						<TabsList>
							<TabsTrigger value="all">{t("notifications-all")}</TabsTrigger>
							<TabsTrigger value="unread">
								{t("notifications-unread")}
								{unreadCount > 0 && <span className="text-primary text-xs">{unreadCount}</span>}
							</TabsTrigger>
						</TabsList>
					</Tabs>
				</div>

				<ScrollArea className="border-border flex max-h-[min(36rem,70dvh)] flex-col border-t">
					{visible.length === 0 && !hasMore ? (
						<div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
							<BellOff size={20} className="text-foreground-muted mb-1" />
							<p className="text-sm font-medium">{t("notifications-empty")}</p>
							<p className="text-foreground-muted text-xs">{t("notifications-empty-description")}</p>
						</div>
					) : (
						visible.map((notification) => (
							<div
								key={notification.delivery_id}
								className="has-data-clickable:hover:bg-background-elevated flex gap-3 border-t px-4 py-4 text-sm transition-colors first:border-t-0 has-data-clickable:cursor-pointer"
							>
								<div className={cn("min-w-0 flex-1", notification.delivery_read_at !== null && "opacity-60")}>
									{notificationToast(notification) ?? (
										<div data-clickable className="flex items-center gap-2">
											{notification.notification_payload.icon && (
												<DynamicIcon
													name={notification.notification_payload.icon}
													size={16}
													className="shrink-0"
													style={{ color: `var(--${notification.notification_payload.color}-500)` }}
												/>
											)}
											<span>{notification.notification_payload.message}</span>
										</div>
									)}
								</div>

								<span className={cn("mt-1.5 size-2 shrink-0 rounded-full", notification.delivery_read_at === null && "bg-primary")} />
							</div>
						))
					)}

					{hasMore && (
						// Remounted per page, so a loader that is still in view after a page loads the next one.
						<div key={notifications.length} ref={loadMoreRef} className="flex h-14 items-center justify-center border-t first:border-t-0">
							<Loader />
						</div>
					)}
				</ScrollArea>
			</PopoverContent>
		</Popover>
	);
};

export default SidebarNotifications;
