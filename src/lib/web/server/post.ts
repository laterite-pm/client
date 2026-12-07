// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import axios from "axios";
import { ResultAsync } from "neverthrow";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { parseServerError } from "@/lib/common/server/server-response";
import { AuthContext } from "@/lib/common/auth";

export function post<T, J extends unknown[], B>(url: string, params?: Record<string, string>, body?: B, headers?: Record<string, string>, authContext?: AuthContext) {
	return ResultAsync.fromPromise(
		(async () => {
			params = params ?? {};
			headers = headers ?? {};

			const response = await axios.post(url, body, {
				headers: headers,
				params: params
			});

			const data = {
				status: response.status,
				message: null,
				error: null,
				data: response.data
			};

			if (!Array.isArray(data.data)) {
				data.data = [data.data];
			}

			return data as LateriteServerResponse<T, J>;
		})(),
		(err: unknown) => parseServerError<T, J>(err, authContext)
	);
}
