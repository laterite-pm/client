// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { fetch as tauriFetch } from "@tauri-apps/plugin-http";
import { AuthContext } from "@/lib/common/auth";
import { validateServerResponse } from "@/lib/common/server/server-response";
import { QueryBody } from "@/lib/common/server/queryv2";
import { formatServerUrl, LateriteServerResponse, ServerRequestProps } from "@/lib/common/server/fetch";
import { ResultAsync } from "neverthrow";
import { appendParams, parseErrorData, parseResponseData, parseTauriRequestError, storeRefreshedTokens, Tokens } from "./request-utils";

interface FetchOptions {
	showToastOnError?: boolean;
	throwOnError?: boolean;
}

let refreshInFlight: Promise<boolean> | null = null;

// Shares one in-flight refresh across concurrent callers so a single refresh runs when
// several requests reject with an expired access token together.
function refreshTokensOnce(authContext?: AuthContext) {
	if (!refreshInFlight) {
		refreshInFlight = refreshTokens(authContext).finally(() => {
			refreshInFlight = null;
		});
	}
	return refreshInFlight;
}

async function refreshTokens(authContext?: AuthContext) {
	const session = authContext?.activeSession;
	if (!session) return false;

	try {
		const response = await executeRequest<Tokens, [], Tokens>(
			{
				host: session.host,
				url: "/auth/token/refresh",
				method: "POST",
				body: {
					access_token: session.access_token,
					refresh_token: session.refresh_token
				}
			},
			authContext,
			false
		);
		const tokens = response.data?.[0];
		if (!tokens) return false;

		await storeRefreshedTokens(session, tokens);
		return true;
	} catch {
		return false;
	}
}

async function executeRequest<T = Record<string, any>, J extends unknown[] = [], B = QueryBody>(
	{ host, url, method, body, params, headers }: ServerRequestProps<B>,
	authContext?: AuthContext,
	allowTokenRefresh = true
): Promise<LateriteServerResponse<T, J>> {
	const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
	const requestHeaders = new Headers();

	for (const [key, value] of Object.entries(headers ?? {})) {
		if (typeof value !== "undefined") requestHeaders.set(key, String(value));
	}

	if (authContext?.activeSession?.access_token && !requestHeaders.has("Authorization")) {
		requestHeaders.set("Authorization", `Bearer ${authContext.activeSession.access_token}`);
	}

	if (!isFormData && method !== "GET" && !requestHeaders.has("Content-Type")) {
		requestHeaders.set("Content-Type", "application/json");
	}

	const requestUrl = appendParams(formatServerUrl(url, host ?? authContext?.activeSession?.host), params);
	// A DELETE only carries a body when the caller passes one.
	const requestBody =
		method === "GET" || (method === "DELETE" && typeof body === "undefined") ? undefined : isFormData ? body : JSON.stringify(body ?? {});
	const response = await tauriFetch(requestUrl, {
		method,
		headers: requestHeaders,
		body: requestBody
	});
	const responseText = await response.text();

	if (response.ok) {
		return parseResponseData<T, J>(response.status, responseText);
	}

	const parsedError = parseErrorData<T, J>(response.status, response.statusText, responseText);
	if (
		allowTokenRefresh &&
		authContext?.activeSession &&
		response.status === 401 &&
		(parsedError.error === "invalid-access-token" || parsedError.error === "expired-access-token") &&
		!url.includes("/auth/token/refresh")
	) {
		if (await refreshTokensOnce(authContext)) {
			return executeRequest<T, J, B>({ host, url, method, body, params, headers }, authContext, false);
		}

		// The refresh token itself is dead — only parseServerError's unrecoverable-401 path
		// runs from here, which leaves access-token errors alone, so sign out explicitly.
		authContext.setAuthenticated(false);
	}

	throw JSON.stringify(parsedError);
}

export async function sendServerRequest<T = Record<string, any>, J extends unknown[] = [], B = QueryBody>(
	{ host, url, method, body, params, headers }: ServerRequestProps<B>,
	authContext?: AuthContext,
	allowTokenRefresh = true
) {
	return ResultAsync.fromPromise(executeRequest<T, J, B>({ host, url, method, body, params, headers }, authContext, allowTokenRefresh), (err: unknown) =>
		parseTauriRequestError<T, J>(err, authContext)
	);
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
