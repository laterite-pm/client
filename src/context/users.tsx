// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { fetchSingle } from "@fetch";
import { AuthContext, useAuth } from "@auth";
import { User } from "@/lib/common/server/entity-types";
import { useTranslation } from "react-i18next";

export type StatusType = "project" | "task";

export interface UsersContext {
	users: Array<User>;
	getUser: (userId: string) => Promise<User | null>;
	/** The URL of a user's profile picture, which answers 404 when the user has none. */
	avatarUrl: (userId?: string) => string | undefined;
}

// Laterite backend uses these Uuids as system actors
export const SYSTEM_USERS: Record<string, "cli" | "cron"> = {
	"00000000-0000-0000-0000-000000000001": "cli",
	"00000000-0000-0000-0000-000000000002": "cron"
};

const UsersContext = createContext<UsersContext | null>(null);

const fetchUser = async (userId: string, authContext: AuthContext) => {
	const user = await fetchSingle<Omit<User, "user_id">>(
		{
			method: "GET",
			url: `/users/${userId}/display`,
			params: { columns: ["email", "first_name", "last_name", "user_created"] }
		},
		authContext
	);
	return user ? { ...user, user_id: userId } : user;
};

export function UsersProvider({ children }: { children: React.ReactNode }) {
	const auth = useAuth();
	const { t } = useTranslation("users");
	const [users, setUsers] = useState<Array<User>>([]);
	const usersRef = useRef<Array<User>>(users);
	const host = auth.activeSession?.host;

	useEffect(() => {
		usersRef.current = users;
	}, [users]);

	const getUser = useCallback(
		async (userId: string) => {
			const systemUser = SYSTEM_USERS[userId];
			if (systemUser) {
				return {
					user_id: userId,
					email: "",
					first_name: t(`users:system.${systemUser}.name`),
					last_name: "",
					user_created: "",
					user_status: "",
					user_last_login: null,
					permissions: []
				};
			}

			const user = usersRef.current.find((u) => {
				return u.user_id === userId;
			});
			if (user) return user;

			const fetchedUser = await fetchUser(userId, auth);

			if (fetchedUser) {
				setUsers((oldUsers) => {
					const exists = oldUsers.some((u) => u.user_id === fetchedUser?.user_id);
					if (exists) {
						return oldUsers.map((u) => (u.user_id === fetchedUser?.user_id ? fetchedUser : u));
					}
					return [...oldUsers, fetchedUser];
				});
			}

			return fetchedUser;
		},
		[auth, t]
	);

	const avatarUrl = useCallback(
		(userId?: string) => {
			if (!host || !userId || userId in SYSTEM_USERS) return undefined;

			return `${host.replace(/\/$/, "")}/api/public/users/${userId}/avatar?variant=thumb`;
		},
		[host]
	);

	return <UsersContext.Provider value={{ users, getUser, avatarUrl }}>{children}</UsersContext.Provider>;
}

export function useUsers() {
	const context = useContext(UsersContext);
	if (!context) {
		throw new Error("useUsers must be used within an UsersProvider");
	}
	return context;
}
