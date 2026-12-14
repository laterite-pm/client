// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { UserPermission } from "@/lib/common/server/entity-types";

export interface AuthContext {
	authenticated: boolean | null;
	setAuthenticated: React.Dispatch<React.SetStateAction<boolean | null>>;
	signIn: (values: { host?: string; email: string; password: string; redirectAfterLogin?: boolean }) => Promise<true | string>;
	signOut: () => void;
	hasPermission: (needsPermission: string | string[]) => boolean;
	setPermissions: (permissions: UserPermission[]) => void;

	// Tauri version specific
	sessions: Array<DisplaySession>;
	setActiveSession: (host: string, userId: string) => Promise<void>;
	activeSession: Session;
	signInWithProvider: (values: { host: string; provider: SsoProvider; redirectAfterLogin?: boolean }) => Promise<true | string>;

	// Web version specific
	setSession: React.Dispatch<React.SetStateAction<Session | null>>;
	signInWithSso: (values: { code: string; redirectAfterLogin?: boolean }) => Promise<true | string>;
}

export interface Session {
	host: string;
	access_token: string;
	refresh_token: string;
	display_name: string;
	email: string;
	user_id: string;
	permissions: UserPermission[];
}
export type DisplaySession = Omit<Session, "access_token" | "refresh_token">;

export type TokenBody = {
	email: string;
	password: string;
};

export type SsoTokenBody = {
	code: string;
	// Proves the desktop app redeeming the code is the one that started the sign-in.
	verifier?: string;
};

export type SsoProvider = "google" | "github";

export type AuthProviders = {
	providers: SsoProvider[];
};
