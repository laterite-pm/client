// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";

import { cn, initials } from "@/lib/common/utils";
import { LucideProps, UserX } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { SYSTEM_USERS, useUsers } from "@/context/users";
import { User } from "@/lib/common/server/entity-types";
import { useTranslation } from "react-i18next";
import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { getUserColor, UserColor } from "@/lib/common/user-color";
import { blurhashToDataURL } from "@/lib/common/image";
import { Loader } from "@/components/ui/loader";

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

const UserAvatar = React.forwardRef<React.ElementRef<typeof Avatar>, UserAvatarProps>(({ user_id, first_name, last_name, className, ...props }, ref) => {
	const { t } = useTranslation("users");
	const { getUser } = useUsers();
	const [user, setUser] = useState<User | null>(null);
	const [cardLoading, setCardLoading] = useState(true);

	const fetchUser = useCallback(
		async (open: boolean) => {
			if (!open) return;

			if (!user_id) {
				setCardLoading(false);
				return;
			}

			setUser(await getUser(user_id));
			setCardLoading(false);
		},
		[user_id]
	);

	const formattedJoinDate = useMemo(() => {
		if (!user?.user_created) return "";
		const date = new Date(user.user_created);
		const month = date.toLocaleDateString("en-US", { month: "long" });
		const year = date.getFullYear();
		return `Joined ${month} ${year}`;
	}, [user?.user_created]);

	return (
		<HoverCard onOpenChange={fetchUser} openDelay={500}>
			<HoverCardTrigger asChild>
				<UserAvatarRaw ref={ref} {...props} className={className} user_id={user_id} first_name={first_name} last_name={last_name} />
			</HoverCardTrigger>
			<HoverCardContent className="w-auto">
				{cardLoading && (
					<div className="flex h-full w-full items-center justify-center p-6">
						<Loader />
					</div>
				)}

				{!cardLoading &&
					(user && user_id && SYSTEM_USERS[user_id] ? (
						<div className="max-w-64 space-y-1">
							<h4 className="text-sm font-semibold">{user.first_name}</h4>
							<div className="text-muted-foreground text-xs">{t(`users:system.${SYSTEM_USERS[user_id]}.description`)}</div>
						</div>
					) : user ? (
						<div className="flex justify-between gap-4">
							<UserAvatarRaw user_id={user_id} first_name={first_name} last_name={last_name} />

							<div className="space-y-1">
								<h4 className="text-sm font-semibold">
									{user.first_name} {user.last_name}
								</h4>
								<div className="text-muted-foreground text-xs">{formattedJoinDate}</div>
							</div>
						</div>
					) : (
						<span className="text-danger">{t("users:not-found")}</span>
					))}
			</HoverCardContent>
		</HoverCard>
	);
});
UserAvatar.displayName = "UserAvatar";

export { Avatar, AvatarImage, AvatarFallback, UserAvatar, UserAvatarRaw };
