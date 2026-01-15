// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useTranslation } from "react-i18next";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { SYSTEM_USERS, useUsers } from "@/context/users";
import { useCallback, useMemo, useState } from "react";
import { User } from "@/lib/common/server/entity-types";
import { UserAvatarRaw } from "@/components/ui/avatar";
import { Loader } from "@/components/ui/loader";

interface UserHoverCardProps {
	children: React.ReactNode;
	userId: string;
}

export const UserHoverCard: React.FC<UserHoverCardProps> = ({ children, userId }) => {
	const { t } = useTranslation("users");
	const { getUser } = useUsers();
	const [user, setUser] = useState<User | null>(null);
	const [cardLoading, setCardLoading] = useState(true);

	const fetchUser = useCallback(
		async (open: boolean) => {
			if (!open) return;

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
		const date = new Date(user.user_created);
		const month = date.toLocaleDateString("en-US", { month: "long" });
		const year = date.getFullYear();
		return `Joined ${month} ${year}`;
	}, [user?.user_created]);

	return (
		<HoverCard onOpenChange={fetchUser} openDelay={500}>
			<HoverCardTrigger asChild>{children}</HoverCardTrigger>
			<HoverCardContent className="w-auto">
				{cardLoading && (
					<div className="flex h-full w-full items-center justify-center p-6">
						<Loader />
					</div>
				)}

				{!cardLoading &&
					(user && SYSTEM_USERS[userId] ? (
						<div className="max-w-64 space-y-1">
							<h4 className="text-sm font-semibold">{user.first_name}</h4>
							<div className="text-muted-foreground text-xs">{t(`users:system.${SYSTEM_USERS[userId]}.description`)}</div>
						</div>
					) : user ? (
						<div className="flex justify-between gap-4">
							<UserAvatarRaw user_id={userId} first_name={user.first_name} last_name={user.last_name} />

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
};
