// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { invoke } from "@tauri-apps/api/core";
import { AuthContext, Session } from "@/lib/common/auth";
import { parseServerError } from "@/lib/common/server/server-response";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

export type Tokens = {
	access_token: string;
	refresh_token: string;
};

export function appendParams(url: string, params?: Record<string, any>) {
	const requestUrl = new URL(url, window.location.origin);

	for (const [key, value] of Object.entries(params ?? {})) {
		if (value === null || typeof value === "undefined") continue;

		if (Array.isArray(value)) {
			requestUrl.searchParams.set(key, value.join(","));
		} else {
			requestUrl.searchParams.set(key, String(value));
		}
	}

	return requestUrl.toString();
}

export function parseResponseData<T = Record<string, any>, J extends unknown[] = []>(status: number, responseText: string): LateriteServerResponse<T, J> {
	let data = responseText ? JSON.parse(responseText) : null;

	if (data !== null && !Array.isArray(data)) {
		data = [data];
	}

	return {
		status,
		message: null,
		error: null,
		data
	} as LateriteServerResponse<T, J>;
}

export function parseErrorData<T = Record<string, any>, J extends unknown[] = []>(status: number, statusText: string, responseText: string): LateriteServerResponse<T, J> {
	let message = statusText || "Request failed";
	let error = statusText || "request-failed";

	if (responseText) {
		try {
			const parsed = JSON.parse(responseText) as Partial<LateriteServerResponse<T, J>>;
			message = parsed.message ?? message;
			error = parsed.error ?? error;
		} catch {
			message = responseText;
		}
	}

	return {
		status,
		message,
		error,
		data: null
	} as LateriteServerResponse<T, J>;
}

export function parseTauriRequestError<T, J extends unknown[]>(err: unknown, authContext?: AuthContext) {
	if (typeof err === "string") {
		return parseServerError<T, J>(err, authContext);
	}

	return {
		status: 0,
		message: err instanceof Error ? err.message : String(err),
		error: "connection-error",
		data: null
	} as LateriteServerResponse<T, J>;
}

export async function storeRefreshedTokens(session: Session, tokens: Tokens) {
	session.access_token = tokens.access_token;
	session.refresh_token = tokens.refresh_token;

	await invoke<string>("store_tokens", {
		host: session.host,
		accessToken: session.access_token,
		refreshToken: session.refresh_token,
		displayName: session.display_name,
		email: session.email,
		userId: session.user_id
	});
}
