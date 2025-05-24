// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { toast } from "sonner";
import { Result } from "neverthrow";
import { LateriteServerResponse, UnionToIntersection } from "@/lib/common/server/fetch";
import { AuthContext } from "@/lib/common/auth";
import axios, { AxiosError } from "axios";

function mergeDefaults<T extends Record<string, any>>(defaults: T, overrides?: Partial<T>): T {
	if (!overrides) return defaults;
	const result = { ...defaults };
	for (const key in overrides) {
		const value = overrides[key];
		if (value !== undefined) {
			result[key] = value;
		}
	}
	return result;
}

interface ValidateServerResponseBaseOptions {
	showToastOnError?: boolean;
	throwOnError?: boolean;
}

interface ValidateServerResponseOptionsArray extends ValidateServerResponseBaseOptions {
	dataType: "array";
}

interface ValidateServerResponseOptionsSingle extends ValidateServerResponseBaseOptions {
	dataType: "single";
}

type ValidateServerResponseOptions = ValidateServerResponseOptionsArray | ValidateServerResponseOptionsSingle;

const defaultOptions: ValidateServerResponseOptions = {
	dataType: "array",
	showToastOnError: true,
	throwOnError: true
};

export function validateServerResponse<T = Record<string, any>, J extends unknown[] = []>(
	r: Result<LateriteServerResponse<T, J>, LateriteServerResponse<T, J>>,
	options?: ValidateServerResponseOptionsArray
): Array<T & UnionToIntersection<J[number]>> | null;

export function validateServerResponse<T = Record<string, any>, J extends unknown[] = []>(
	r: Result<LateriteServerResponse<T, J>, LateriteServerResponse<T, J>>,
	options?: ValidateServerResponseOptionsSingle
): (J extends [] ? T : T & J[number]) | null;

export function validateServerResponse<T = Record<string, any>, J extends unknown[] = []>(
	r: Result<LateriteServerResponse<T, J>, LateriteServerResponse<T, J>>,
	options?: ValidateServerResponseOptions
) {
	const opts = mergeDefaults(defaultOptions, options);

	return r.match(
		(data) => {
			if (opts.dataType === "array") return data?.data ?? null;
			if (opts.dataType === "single") return data?.data?.[0] ?? null;
			return null;
		},
		(err) => {
			if (opts.showToastOnError && err.status !== 401) toast.error(err.message);
			if (opts.throwOnError) console.error(err);
			return null;
		}
	);
}

export function parseResponse<T = Record<string, any>, J extends unknown[] = []>(r: string): LateriteServerResponse<T, J> {
	const parsed = JSON.parse(r) as LateriteServerResponse<T, J>;

	if (parsed.data !== null) {
		// @ts-expect-error server sends data as string
		parsed.data = JSON.parse(parsed.data);

		// Single data is converted to an array to ensure
		// consistency in the codebase without having typechecks
		if (!Array.isArray(parsed.data)) {
			// @ts-expect-error is read as null
			parsed.data = [parsed.data];
		}
	}

	return parsed;
}

export function convertAxiosErrorToServerResponse<T, J extends unknown[]>(err: AxiosError): LateriteServerResponse<T, J> {
	const response = err.response;
	if (response && response.data && typeof response.data === "object") {
		const data = response.data as Partial<LateriteServerResponse<T, J>>;
		return {
			status: data.status ?? response.status ?? 500,
			message: data.message ?? err.message ?? "Request failed",
			error: data.error ?? err.message ?? "Unknown error",
			data: data.data ?? null
		} as LateriteServerResponse<T, J>;
	}

	return {
		status: response?.status ?? 500,
		message: err.message ?? "Request failed",
		error: err.message ?? "Unknown error",
		data: null
	} as LateriteServerResponse<T, J>;
}

export function parseServerError<T, J extends unknown[]>(err: unknown, authContext?: AuthContext) {
	let parsedError: LateriteServerResponse<T, J> | undefined = undefined;

	if (typeof err === "string") {
		try {
			parsedError = JSON.parse(err) as LateriteServerResponse<T, J>;
		} catch (parseErr) {
			return {
				status: 500,
				message: "Error could not be parsed",
				error: err as string,
				data: null
			} as LateriteServerResponse<T, J>;
		}
	}

	if (axios.isAxiosError(err)) {
		parsedError = convertAxiosErrorToServerResponse<T, J>(err);
	}

	if (typeof parsedError !== "undefined") {
		if (typeof authContext !== "undefined") {
			// Access-token errors are refreshed and retried by the fetch layer, so only
			// unrecoverable 401s force a sign-out here.
			const recoverable = parsedError.error === "expired-access-token" || parsedError.error === "invalid-access-token";
			if (parsedError.status === 401 && !recoverable) {
				authContext.setAuthenticated(false);
			}
		}

		return parsedError;
	}

	return {
		status: 500,
		message: "Unknown error",
		error: err as string,
		data: null
	} as LateriteServerResponse<T, J>;
}
