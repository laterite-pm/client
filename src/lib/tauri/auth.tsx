// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import { Context, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import PageLoader from "@/components/layout/page-loader";
import { router } from "@/app";
import { Tokens } from "@/routes/connect";
import { sendServerRequest } from "@fetch";
import { useTranslation } from "react-i18next";
import { User, UserPermission } from "@/lib/common/server/entity-types";
import { toast } from "sonner";
import { type AuthContext, Session, TokenBody, SsoTokenBody, DisplaySession } from "@/lib/common/auth";
import { permissionMatch } from "../common/permission";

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

const toDisplaySession = (s: Session): DisplaySession => ({
	host: s.host,
	display_name: s.display_name,
	email: s.email,
	user_id: s.user_id,
	permissions: s.permissions
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const { t } = useTranslation("auth");
	const [authenticated, setAuthenticated] = useState<boolean | null>(null);
	const [session, setSession] = useState<Session | null>(null);
	const [error, setError] = useState<string>();
	const [sessions, setSessions] = useState<Array<DisplaySession>>([]);

	const refreshSessions = useCallback(async () => {
		const raw = (await invoke<Array<Session>>("get_sessions")) ?? [];
		setSessions(raw.map(toDisplaySession));
	}, []);

	useEffect(() => {
		refreshSessions().catch((e) => console.error(e));
	}, [refreshSessions]);

	const startSession = useCallback(async (host: string, tokens: Tokens, redirectAfterLogin: boolean): Promise<true | string> => {
		// Get user first and last name
		const me = await sendServerRequest<User>({
			host: host,
			url: "/auth/me",
			method: "GET",
			headers: {
				Authorization: "Bearer " + tokens.access_token
			}
		});

		return me.match(
			async (user) => {
				if (user.data === null || user.data.length === 0) return t("error.user-data");

				const userRecord = user.data[0];

				const newSession: Session = {
					host: host,
					access_token: tokens.access_token,
					refresh_token: tokens.refresh_token,
					display_name: `${userRecord.first_name} ${userRecord.last_name}`,
					email: userRecord.email,
					user_id: userRecord.user_id,
					permissions: userRecord.permissions
				};

				try {
					await invoke<string>("store_tokens", {
						host: newSession.host,
						accessToken: newSession.access_token,
						refreshToken: newSession.refresh_token,
						displayName: newSession.display_name,
						email: newSession.email,
						userId: newSession.user_id
					});
				} catch (e) {
					console.error(e);
					return t("error.store-tokens");
				}

				setSession(newSession);
				setSessions((prev) => {
					const idx = prev.findIndex((s) => s.host === newSession.host && s.user_id === newSession.user_id);
					const ds = toDisplaySession(newSession);
					if (idx === -1) return [...prev, ds];
					const next = prev.slice();
					next[idx] = ds;
					return next;
				});
				setAuthenticated(true);

				if (redirectAfterLogin) {
					// The standalone /connect window closes itself and spawns the main window
					// via after_new_connection. From the main window we just route back to /app —
					// React state above already reflects the new active session.
					if (getCurrentWindow().label === "connect") {
						await invoke<string>("after_new_connection");
					} else {
						router.navigate({ to: "/app" });
					}
				}

				return true;
			},
			(err) => {
				console.error(err);
				return t("error.user-data");
			}
		);
	}, []);

	const signIn = useCallback<AuthContext["signIn"]>(
		async ({ host, email, password, redirectAfterLogin = true }) => {
			const r = await sendServerRequest<Tokens, any, TokenBody>({
				host: host,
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

					const resolvedHost = host ?? session?.host;

					if (!resolvedHost) return t("error.user-data");

					return startSession(resolvedHost, response_data, redirectAfterLogin);
				},
				(err) => {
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
		},
		[session]
	);

	const signInWithProvider = useCallback<AuthContext["signInWithProvider"]>(async ({ host, provider, redirectAfterLogin = true }) => {
		// The server only trades the code for tokens together with this verifier, so a code
		// picked up by another program on this computer is worthless.
		const verifier = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, "0")).join("");
		const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
		const challenge = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");

		let code: string;
		try {
			code = await invoke<string>("sso_sign_in", { host, provider, challenge });
		} catch (e) {
			console.error(e);
			if (e === "user-pending") return t("pending.description");
			return t(`error.${e}`, { defaultValue: t("error.sso-failed") });
		}

		const r = await sendServerRequest<Tokens, any, SsoTokenBody>({
			host: host,
			url: "/auth/token/sso",
			method: "POST",
			body: {
				code: code,
				verifier: verifier
			}
		});

		return r.match(
			async (r) => {
				const response_data = r.data?.[0];

				if (typeof response_data === "undefined") {
					return t("error.empty-response");
				}

				return startSession(host, response_data, redirectAfterLogin);
			},
			(err) => {
				console.error(err);
				if (err.error === "invalid-sso-code") return t("error.sso-failed");
				else if (err.error === "connection-error") return t("error.connection-error");
				else return t("error.unexpected-error");
			}
		);
	}, []);

	const setActiveSession = async (host: string, userId: string) => {
		invoke("set_active_session", { host, userId })
			.then(async () => {
				window.location.reload();
			})
			.catch((e) => {
				console.error(e);
				toast(e);
			});
	};

	const hasPermission = useCallback(
		(needsPermission: string | string[]) => {
			if (!session) return false;

			return permissionMatch(session.permissions, needsPermission);
		},
		[session]
	);

	const setPermissions = useCallback((permissions: UserPermission[]) => {
		setSession((prev) => (prev ? { ...prev, permissions } : prev));
	}, []);

	// Get user session if it exists
	const getSessionInvoked = useRef(false);
	useEffect(() => {
		if (getSessionInvoked.current) return;
		getSessionInvoked.current = true;

		invoke<Session>("get_active_session")
			.then(async (session) => {
				setSession(session);
				setAuthenticated(true);
				setError(undefined);
			})
			.catch(() => {
				setSession(null);
				setAuthenticated(false);

				// Without a stored session there is nobody to sign back in as, so only a new connection helps.
				if (window.location.pathname !== "/connect") window.location.replace("/connect");
			});
	}, []);

	// Opens the app path of a laterite:// link, whether it arrived while running or started the app.
	useEffect(() => {
		if (!authenticated || getCurrentWindow().label !== "main") return;

		const openPath = () =>
			invoke<string | null>("take_deep_link_path").then((path) => {
				if (path) router.navigate({ href: path });
			});

		openPath();
		const unlisten = listen("deep-link", openPath);

		return () => {
			unlisten.then((stop) => stop());
		};
	}, [authenticated]);

	return (
		// @ts-expect-error - Tauri and Web versions of LT share the same AuthContext type
		// but some values only exist for either
		<AuthContext.Provider value={{ authenticated, setAuthenticated, hasPermission, setPermissions, activeSession: session, signIn, signInWithProvider, sessions, setActiveSession }}>
			{(session === null || authenticated === null) && !(router.state.location.pathname === "/connect") ? <PageLoader error={error} fallbackColors /> : children}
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
