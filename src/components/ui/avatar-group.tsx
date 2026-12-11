// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import type React from "react";
import { Avatar, AvatarFallback, UserAvatar, UserAvatarRaw } from "@/components/ui/avatar";
import { cn } from "@/lib/common/utils";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { useAuth } from "@auth";

export interface UserAvatarGroupProps extends React.HTMLAttributes<HTMLDivElement> {
	/**
	 * An array of user items to display
	 */
	users: {
		user_id?: string;
		first_name?: string;
		last_name?: string;
	}[];
	/**
	 * Maximum number of avatars to display before showing a count
	 */
	maxCount?: number;
	/**
	 * Amount of overlap between avatars (in pixels)
	 */
	overlap?: number;
	/**
	 * Size of the avatars
	 */
	size?: "xs" | "sm" | "md" | "lg";
	/**
	 * Whether hovering an avatar shows the card of that user, turn it off when the group itself opens something on hover
	 */
	hoverCards?: boolean;
}

export function UserAvatarGroup({ users, maxCount = 4, overlap = 8, size = "md", hoverCards = true, className, ...props }: UserAvatarGroupProps) {
	const { activeSession } = useAuth();
	const sortedUsers = [...users].sort((a, b) => {
		if (a.user_id === activeSession?.user_id) return -1;
		if (b.user_id === activeSession?.user_id) return 1;
		return 0;
	});
	const visibleUsers = sortedUsers.slice(0, maxCount);
	const remainingUsers = sortedUsers.slice(maxCount);
	const remainingCount = Math.max(0, sortedUsers.length - maxCount);

	const sizeClasses = {
		xs: "h-7 w-7 text-xs",
		sm: "h-8 w-8 text-xs",
		md: "h-10 w-10 text-sm",
		lg: "h-12 w-12 text-base"
	};

	return (
		<div className={cn("relative flex items-center", className)} {...props}>
			<div className="flex">
				{visibleUsers.map((user, index) => (
					<div
						key={user.user_id || index}
						className="relative hover:z-1000!"
						style={{
							marginLeft: index === 0 ? 0 : -overlap,
							zIndex: visibleUsers.length - index
						}}
					>
						{/* The fallback colors are translucent, the background keeps the avatar underneath from showing through. */}
						<div
							data-slot="avatar-group-item"
							className={cn(sizeClasses[size], "border-background bg-background flex items-center justify-center overflow-hidden rounded-full border-2")}
						>
							{hoverCards ? (
								<UserAvatar user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />
							) : (
								<UserAvatarRaw user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />
							)}
						</div>
					</div>
				))}

				{remainingCount > 0 && !hoverCards && (
					<div className="relative hover:z-1000!" style={{ marginLeft: -overlap, zIndex: 0 }}>
						<Avatar data-slot="avatar-group-item" className={cn(sizeClasses[size], "border-background bg-background-surface border-2")}>
							<AvatarFallback>+{remainingCount}</AvatarFallback>
						</Avatar>
					</div>
				)}

				{remainingCount > 0 && hoverCards && (
					<HoverCard openDelay={500}>
						<HoverCardTrigger>
							<div
								className="relative hover:z-1000!"
								style={{
									marginLeft: -overlap,
									zIndex: 0
								}}
							>
								<Avatar className={cn(sizeClasses[size], "border-background bg-background-surface border-2")}>
									<AvatarFallback>+{remainingCount}</AvatarFallback>
								</Avatar>
							</div>
						</HoverCardTrigger>
						<HoverCardContent className="max-h-50 w-auto overflow-auto">
							<div className="flex flex-col gap-2">
								{remainingUsers.map((user, index) => (
									<div key={user.user_id || index} className="flex items-center gap-3">
										<UserAvatarRaw user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />
										<span className="text-sm">
											{user.first_name} {user.last_name}
										</span>
									</div>
								))}
							</div>
						</HoverCardContent>
					</HoverCard>
				)}
			</div>
		</div>
	);
}
