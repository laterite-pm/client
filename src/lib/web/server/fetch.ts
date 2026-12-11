// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { AuthContext, Session } from "@/lib/common/auth";
import { get } from "./get";
import { post } from "./post";
import { patch } from "./patch";
import { put } from "./put";
import { del } from "./delete";
import { formatServerUrl, ServerRequestProps } from "@/lib/common/server/fetch";
import { QueryBody } from "@/lib/common/server/queryv2";
import { validateServerResponse } from "@/lib/common/server/server-response";
import { Tokens } from "@/routes/connect";
import { errAsync, ResultAsync } from "neverthrow";
import { apiHost } from "@/lib/common/api-host";

let refreshInFlight: Promise<Session | null> | null = null;

// Shares one in-flight refresh across concurrent callers so the rotating refresh token
// is only spent once when several requests reject with an expired access token together.
function refreshSessionOnce(authContext: AuthContext): Promise<Session | null> {
	if (!refreshInFlight) {
		refreshInFlight = refreshSession(authContext).finally(() => {
			refreshInFlight = null;
		});
	}
	return refreshInFlight;
}

async function refreshSession(authContext: AuthContext): Promise<Session | null> {
	const session = authContext.activeSession;
	if (!session) return null;

	// A refresh token works once and every tab shares the same session, so tabs take turns.
	// Web Locks only exist in secure contexts.
	if (navigator.locks) {
		return navigator.locks.request("lt_session_refresh", () => refreshStoredSession(session, authContext));
	}
	return refreshStoredSession(session, authContext);
}

async function refreshStoredSession(session: Session, authContext: AuthContext): Promise<Session | null> {
	const stored = localStorage.getItem("lt_session");
	if (!stored) return null;

	const storedSession = JSON.parse(stored) as Session;

	// Another tab refreshed already, the token this tab holds has been spent.
	if (storedSession.refresh_token !== session.refresh_token) {
		authContext.setSession(storedSession);
		return storedSession;
	}

	// No authContext is passed so a 401 from this route does not recursively flip auth state.
	const result = await post<Tokens, never[], Tokens>(`${apiHost}/api/internal/auth/token/refresh`, undefined, {
		access_token: session.access_token,
		refresh_token: session.refresh_token
	});

	return result.match(
		(tokens) => {
			const refreshed = tokens.data?.[0];
			if (!refreshed) return null;

			const newSession: Session = {
				...session,
				access_token: refreshed.access_token,
				refresh_token: refreshed.refresh_token
			};

			localStorage.setItem("lt_session", JSON.stringify(newSession));
			authContext.setSession(newSession);
			return newSession;
		},
		() => null
	);
}

// Matches the tauri appendParams behavior: arrays become comma-separated strings
// instead of axios' default repeated key[]= params.
function normalizeParams(params?: Record<string, any>) {
	if (!params) return params;

	const normalized: Record<string, any> = {};
	for (const [key, value] of Object.entries(params)) {
		if (value === null || typeof value === "undefined") continue;
		normalized[key] = Array.isArray(value) ? value.join(",") : value;
	}

	return normalized;
}

function dispatchRequest<T, J extends unknown[], B>(
	method: ServerRequestProps<B>["method"],
	url: string,
	params: Record<string, any> | undefined,
	body: B | undefined,
	headers: Record<string, any>,
	authContext?: AuthContext
) {
	if (method === "POST") return post<T, J, B>(url, params, body, headers, authContext);
	if (method === "PATCH") return patch<T, J, B>(url, params, body, headers, authContext);
	if (method === "PUT") return put<T, J, B>(url, params, body, headers, authContext);
	if (method === "DELETE") return del<T, J, B>(url, params, body, headers, authContext);
	return get<T, J>(url, params, headers, authContext);
}

export async function sendServerRequest<T = Record<string, any>, J extends unknown[] = [], B = QueryBody>(
	{ url, method, body, params, headers }: ServerRequestProps<B>,
	authContext?: AuthContext
) {
	url = formatServerUrl(url, apiHost);
	params = normalizeParams(params);
	const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

	// Add access token to headers
	const requestHeaders: Record<string, any> = { ...(headers ?? {}) };
	if (authContext?.activeSession?.access_token && !requestHeaders["Authorization"]) {
		requestHeaders["Authorization"] = `Bearer ${authContext.activeSession.access_token}`;
	}
	if (!isFormData && !requestHeaders["Content-Type"]) {
		requestHeaders["Content-Type"] = "application/json";
	}

	const request = dispatchRequest<T, J, B>(method, url, params, body, requestHeaders, authContext);

	return request.orElse((err) => {
		const recoverable = err.status === 401 && (err.error === "expired-access-token" || err.error === "invalid-access-token");
		if (!recoverable || !authContext?.activeSession || url.includes("/auth/token/refresh")) {
			return errAsync(err);
		}

		return ResultAsync.fromPromise(refreshSessionOnce(authContext), () => err).andThen((newSession) => {
			if (!newSession) {
				authContext.signOut();
				return errAsync(err);
			}

			const retryHeaders = { ...requestHeaders, Authorization: `Bearer ${newSession.access_token}` };
			return dispatchRequest<T, J, B>(method, url, params, body, retryHeaders, authContext).orElse((retryErr) => {
				if (retryErr.status === 401) {
					authContext.signOut();
				}
				return errAsync(retryErr);
			});
		});
	});
}

interface FetchOptions {
	showToastOnError?: boolean;
	throwOnError?: boolean;
}

export async function fetch<T = Record<string, any>, J extends unknown[] = [], B = QueryBody>(props: ServerRequestProps<B>, authContext?: AuthContext, options?: FetchOptions) {
	const parsed = await sendServerRequest<T, J, B>(props, authContext);
	return validateServerResponse<T, J>(parsed, { dataType: "array", showToastOnError: options?.showToastOnError, throwOnError: options?.throwOnError });
}

export async function fetchSingle<T = Record<string, any>, J extends unknown[] = [], B = QueryBody>(
	props: ServerRequestProps<B>,
	authContext?: AuthContext,
	options?: FetchOptions
) {
	const parsed = await sendServerRequest<T, J, B>(props, authContext);
	return validateServerResponse<T, J>(parsed, { dataType: "single", showToastOnError: options?.showToastOnError, throwOnError: options?.throwOnError });
}
