// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";

import { cn, initials } from "@/lib/common/utils";
import { CalendarDays, FolderKanban, ListChecks, LucideProps, Mail, UserX } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { SYSTEM_USERS, useUsers } from "@/context/users";
import { User } from "@/lib/common/server/entity-types";
import { useTranslation } from "react-i18next";
import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { getUserColor, UserColor } from "@/lib/common/user-color";
import { blurhashToDataURL } from "@/lib/common/image";
import { Loader } from "@/components/ui/loader";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { useQuery } from "@tanstack/react-query";

const Avatar = React.forwardRef<React.ElementRef<typeof AvatarPrimitive.Root>, React.ComponentPropsWithoutRef<typeof AvatarPrimitive.Root>>(({ className, ...props }, ref) => {
	return <AvatarPrimitive.Root ref={ref} data-slot="avatar" className={cn("relative flex size-8 shrink-0 overflow-hidden rounded-full", className)} {...props} />;
});
Avatar.displayName = "Avatar";

function AvatarImage({ className, blurhash, ...props }: React.ComponentProps<typeof AvatarPrimitive.Image> & { blurhash?: string }) {
	const placeholder = useMemo(() => (blurhash ? blurhashToDataURL(blurhash) : undefined), [blurhash]);

	return (
		<>
			{placeholder && (
				<div aria-hidden data-slot="avatar-blurhash" className="absolute inset-0 size-full bg-cover bg-center" style={{ backgroundImage: `url(${placeholder})` }} />
			)}
			<AvatarPrimitive.Image data-slot="avatar-image" className={cn("relative aspect-square size-full object-cover", className)} {...props} />
		</>
	);
}

function AvatarFallback({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Fallback>) {
	return (
		<AvatarPrimitive.Fallback
			data-slot="avatar-fallback"
			className={cn("bg-background-surface flex size-full items-center justify-center rounded-full", className)}
			{...props}
		/>
	);
}

interface UserAvatarProps extends React.ComponentPropsWithoutRef<typeof Avatar> {
	user_id?: string;
	displayName?: string;
	first_name?: string;
	last_name?: string;
	hover_icon?: React.ForwardRefExoticComponent<Omit<LucideProps, "ref"> & React.RefAttributes<SVGSVGElement>> | IconName;
}
export const avatarColorVariants = {
	success: "bg-success/20 text-success",
	primary: "bg-primary/20 text-primary",
	danger: "bg-danger/20 text-danger",
	info: "bg-info/20 text-info",
	notice: "bg-notice/20 text-notice",
	warning: "bg-warning/20 text-warning"
} as Record<UserColor, string>;

const UserAvatarRaw = React.forwardRef<React.ElementRef<typeof Avatar>, UserAvatarProps>(
	({ user_id, displayName, first_name, last_name, className, hover_icon: Icon, ...props }, ref) => {
		const { avatarUrl } = useUsers();
		const image = avatarUrl(user_id);

		const variant = useMemo(() => avatarColorVariants[user_id ? getUserColor(user_id) : "primary"], [user_id]);

		return (
			<Avatar ref={ref} className={cn("group text-xs", className)} {...props}>
				<AvatarImage src={image} />
				<AvatarFallback className={variant}>{typeof user_id === "undefined" ? <UserX /> : initials(displayName ?? first_name + " " + last_name)}</AvatarFallback>

				{Icon && (
					<div className="text-primary bg-background-surface/20 absolute flex h-full w-full items-center justify-center opacity-0 backdrop-blur transition-all group-hover:opacity-100">
						{typeof Icon === "string" ? <DynamicIcon name={Icon} className="size-4 max-sm:size-3" /> : <Icon className="size-4 max-sm:size-3" />}
					</div>
				)}
			</Avatar>
		);
	}
);
UserAvatarRaw.displayName = "UserAvatarRaw";

interface UserHoverCardProps {
	children: React.ReactNode;
	userId?: string;
}

/**
 * Shows a user's profile card when the children are hovered.
 * The children act as the trigger, so they must forward their ref and spread their props.
 */
const UserHoverCard: React.FC<UserHoverCardProps> = ({ children, userId }) => {
	const { t, i18n } = useTranslation("users");
	const { getUser } = useUsers();
	const [user, setUser] = useState<User | null>(null);
	const [cardLoading, setCardLoading] = useState(true);
	const [cardOpened, setCardOpened] = useState(false);
	const auth = useAuth();

	// Only requested once the card is opened, avatars are rendered in long lists.
	const { data: shared } = useQuery({
		queryKey: ["user-shared", userId],
		queryFn: () =>
			fetchSingle<{ open_tasks: number; projects: number }>({ method: "GET", url: `/users/${userId}/shared` }, auth, { showToastOnError: false, throwOnError: false }),
		enabled: cardOpened && !!userId && userId !== auth.activeSession?.user_id && !SYSTEM_USERS[userId],
		staleTime: 5 * 60 * 1000
	});

	const fetchUser = useCallback(
		async (open: boolean) => {
			if (!open) return;

			setCardOpened(true);

			if (!userId) {
				setCardLoading(false);
				return;
			}

			setUser(await getUser(userId));
			setCardLoading(false);
		},
		[userId]
	);

	const formattedJoinDate = useMemo(() => {
		if (!user?.user_created) return "";
		return new Date(user.user_created).toLocaleDateString(i18n.language, { month: "long", year: "numeric" });
	}, [user?.user_created, i18n.language]);

	return (
		<HoverCard onOpenChange={fetchUser} openDelay={500}>
			<HoverCardTrigger asChild>{children}</HoverCardTrigger>
			<HoverCardContent className="w-auto overflow-hidden p-0">
				{cardLoading && (
					<div className="flex h-full w-full items-center justify-center p-6">
						<Loader />
					</div>
				)}

				{!cardLoading &&
					(user && userId && SYSTEM_USERS[userId] ? (
						<div className="max-w-64 space-y-1 p-4">
							<h4 className="text-sm font-semibold">{user.first_name}</h4>
							<div className="text-muted-foreground text-xs">{t(`users:system.${SYSTEM_USERS[userId]}.description`)}</div>
						</div>
					) : user ? (
						<div className="w-64">
							<div className={cn("h-12", avatarColorVariants[userId ? getUserColor(userId) : "primary"])} />

							<div className="flex flex-col gap-3 px-4 pb-4">
								{/* The fallback color is translucent, the background keeps the banner from showing through. */}
								<UserAvatarRaw
									className="border-popover bg-popover -mt-7 size-14 border-4 text-base"
									user_id={userId}
									first_name={user.first_name}
									last_name={user.last_name}
								/>

								<h4 className="truncate text-base leading-5 font-semibold">
									{user.first_name} {user.last_name}
								</h4>

								<div className="flex flex-col gap-2 border-t pt-3">
									{user.email && (
										<a href={`mailto:${user.email}`} className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-xs">
											<Mail className="size-3.5 shrink-0" />
											<span className="truncate">{user.email}</span>
										</a>
									)}

									{formattedJoinDate && (
										<div className="text-muted-foreground flex items-center gap-2 text-xs">
											<CalendarDays className="size-3.5 shrink-0" />
											{t("users:joined", { date: formattedJoinDate })}
										</div>
									)}
								</div>

								{shared && (shared.open_tasks > 0 || shared.projects > 0) && (
									<div className="flex flex-col gap-2 border-t pt-3">
										{shared.open_tasks > 0 && (
											<div className="text-muted-foreground flex items-center gap-2 text-xs">
												<ListChecks className="size-3.5 shrink-0" />
												{t("users:shared.open-tasks", { count: shared.open_tasks })}
											</div>
										)}

										{shared.projects > 0 && (
											<div className="text-muted-foreground flex items-center gap-2 text-xs">
												<FolderKanban className="size-3.5 shrink-0" />
												{t("users:shared.projects", { count: shared.projects })}
											</div>
										)}
									</div>
								)}
							</div>
						</div>
					) : (
						<div className="text-danger p-4">{t("users:not-found")}</div>
					))}
			</HoverCardContent>
		</HoverCard>
	);
};

const UserAvatar = React.forwardRef<React.ElementRef<typeof Avatar>, UserAvatarProps>(({ user_id, first_name, last_name, className, ...props }, ref) => {
	return (
		<UserHoverCard userId={user_id}>
			<UserAvatarRaw ref={ref} {...props} className={className} user_id={user_id} first_name={first_name} last_name={last_name} />
		</UserHoverCard>
	);
});
UserAvatar.displayName = "UserAvatar";

export { Avatar, AvatarImage, AvatarFallback, UserAvatar, UserAvatarRaw, UserHoverCard };
