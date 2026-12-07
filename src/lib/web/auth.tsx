// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createContext, useCallback, useContext, useState, useEffect, Context } from "react";
import PageLoader from "@/components/layout/page-loader";
import { router } from "@/app";
import { Tokens } from "@/routes/connect";
import { sendServerRequest } from "@fetch";
import { useTranslation } from "react-i18next";
import { User, UserPermission } from "@/lib/common/server/entity-types";
import { type AuthContext, Session, TokenBody, SsoTokenBody } from "@/lib/common/auth";
import { permissionMatch } from "../common/permission";
import { apiHost } from "@/lib/common/api-host";

export { type AuthContext };

type GlobalAuthContextRegistry = typeof globalThis & {
	__APP_AUTH_CONTEXT__?: Context<AuthContext | null>;
};

const globalAuthContextRegistry = globalThis as GlobalAuthContextRegistry;

// Keep a stable Context instance across Vite HMR reloads to avoid provider/consumer
// mismatches when the module is re-evaluated.
const AuthContext = globalAuthContextRegistry.__APP_AUTH_CONTEXT__ ?? createContext<AuthContext | null>(null);

if (import.meta.env.DEV) {
	globalAuthContextRegistry.__APP_AUTH_CONTEXT__ = AuthContext;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const { t } = useTranslation("auth");
	const [authenticated, setAuthenticated] = useState<boolean | null>(null);
	const [session, setSession] = useState<Session | null>(null);
	const [error, _setError] = useState<string>();

	const startSession = useCallback(async (tokens: Tokens, redirectAfterLogin: boolean): Promise<true | string> => {
		// Get user first and last name
		const me = await sendServerRequest<User>({
			url: "/auth/me",
			method: "GET",
			headers: {
				Authorization: "Bearer " + tokens.access_token
			}
		});

		return me.match(
			async (user) => {
				if (user.data !== null && user.data.length > 0) {
					const displayName = `${user.data[0].first_name} ${user.data[0].last_name}`;

					try {
						// Store tokens in localStorage
						const sessionData: Session = {
							host: apiHost,
							access_token: tokens.access_token,
							refresh_token: tokens.refresh_token,
							display_name: displayName,
							email: user.data[0].email,
							user_id: user.data[0].user_id,
							permissions: user.data[0].permissions
						};

						localStorage.setItem("lt_session", JSON.stringify(sessionData));
						setSession(sessionData);
						setAuthenticated(true);
						if (redirectAfterLogin) router.navigate({ to: "/app" });
						return true;
					} catch (e) {
						console.error(e);
						return t("error.store-tokens");
					}
				} else return t("error.user-data");
			},
			(err) => {
				console.error(err);
				return t("error.user-data");
			}
		);
	}, []);

	const signIn = useCallback<AuthContext["signIn"]>(async ({ email, password, redirectAfterLogin = true }) => {
		const r = await sendServerRequest<Tokens, any, TokenBody>({
			url: "/auth/token",
			method: "POST",
			body: {
				email: email,
				password: password
			}
		});

		return r.match(
			async (r) => {
				const response_data = r.data?.[0];

				if (typeof response_data === "undefined") {
					return t("error.empty-response");
				}

				return startSession(response_data, redirectAfterLogin);
			},
			(err) => {
				console.error(err);
				if (err.error === "invalid-password") return t("error.invalid-password");
				else if (err.error === "unknown-email-address") return t("error.unknown-email-address");
				else if (err.error === "google-sso-required") return t("error.google-sso-required");
				else if (err.error === "sso-required") return t("error.sso-required");
				else if (err.error === "risk-blocked") return t("error.risk-blocked");
				else if (err.error === "user-blocked") return t("error.user-blocked");
				else if (err.error === "connection-error") return t("error.connection-error");
				else if (err.error === "invalid-url") return t("error.invalid-url");
				else return t("error.unexpected-error");
			}
		);
	}, []);

	const signInWithSso = useCallback<AuthContext["signInWithSso"]>(async ({ code, redirectAfterLogin = true }) => {
		const r = await sendServerRequest<Tokens, any, SsoTokenBody>({
			url: "/auth/token/sso",
			method: "POST",
			body: {
				code: code
			}
		});

		return r.match(
			async (r) => {
				const response_data = r.data?.[0];

				if (typeof response_data === "undefined") {
					return t("error.empty-response");
				}

				return startSession(response_data, redirectAfterLogin);
			},
			(err) => {
				console.error(err);
				if (err.error === "invalid-sso-code") return t("error.sso-failed");
				else if (err.error === "connection-error") return t("error.connection-error");
				else return t("error.unexpected-error");
			}
		);
	}, []);

	const signOut = useCallback(() => {
		const storedSession = localStorage.getItem("lt_session");
		if (storedSession) {
			sendServerRequest<never, any, { refresh_token: string }>({
				url: "/auth/token/revoke",
				method: "POST",
				body: {
					refresh_token: (JSON.parse(storedSession) as Session).refresh_token
				}
			});
		}

		localStorage.removeItem("lt_session");
		setSession(null);
		setAuthenticated(false);
		const redirect = router.state.location.pathname.startsWith("/webauth") ? undefined : router.state.location.href;
		router.navigate({ to: "/webauth/sign-in", search: { redirect } });
	}, []);

	const hasPermission = useCallback(
		(needsPermission: string | string[]) => {
			if (!session) return false;

			return permissionMatch(session.permissions, needsPermission);
		},
		[session]
	);

	const setPermissions = useCallback((permissions: UserPermission[]) => {
		setSession((prev) => {
			if (!prev) return prev;
			const next = { ...prev, permissions };
			localStorage.setItem("lt_session", JSON.stringify(next));
			return next;
		});
	}, []);

	// Load session from localStorage on initial render
	useEffect(() => {
		const pathname = router.state.location.pathname;
		const isPublicPath = pathname.startsWith("/webauth") || pathname === "/invite/accept-email";
		try {
			const storedSession = localStorage.getItem("lt_session");
			if (storedSession) {
				const parsedSession = JSON.parse(storedSession) as Session;
				setSession(parsedSession);
				setAuthenticated(true);
			} else {
				setAuthenticated(false);
				if (!isPublicPath) {
					router.navigate({ to: "/webauth/sign-in", search: { redirect: router.state.location.href } });
				}
			}
		} catch (err) {
			console.error("Error loading auth session:", err);
			setAuthenticated(false);
			if (!isPublicPath) {
				router.navigate({ to: "/webauth/sign-in", search: { redirect: router.state.location.href } });
			}
		}
	}, []);

	// Tabs share one session, and a token refresh in one of them replaces the tokens for all.
	useEffect(() => {
		const onStorage = (event: StorageEvent) => {
			if (event.key !== "lt_session" || event.newValue === null) return;
			const storedSession = JSON.parse(event.newValue) as Session;
			setSession((prev) => (prev ? storedSession : prev));
		};

		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, []);

	return (
		<AuthContext.Provider
			// but some values only exist for either
			value={{
				authenticated,
				setAuthenticated,
				hasPermission,
				setPermissions,
				// @ts-expect-error - Tauri and Web versions of LT share the same AuthContext type
				activeSession: session,
				setSession,
				signIn,
				signInWithSso,
				signOut
			}}
		>
			{(session === null || authenticated === null) && !router.state.location.pathname.includes("webauth") && router.state.location.pathname !== "/invite/accept-email" ? <PageLoader error={error} fallbackColors /> : children}
		</AuthContext.Provider>
	);
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (!context) {
		throw new Error("useAuth must be used within an AuthProvider");
	}
	return context;
}
