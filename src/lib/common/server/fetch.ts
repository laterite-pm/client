// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { QueryBody } from "./queryv2";

export interface ServerRequestProps<B = QueryBody> {
	host?: string;
	url: string;
	method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
	body?: B;
	params?: Record<string, any>;
	headers?: Record<string, any>;
}

export function formatServerUrl(url: string, host?: string) {
	url = url.startsWith("/") ? url.slice(1) : url;
	// Paths under /public/ are on the public API, which needs no token.
	url = url.startsWith("public/") ? "/api/" + url : "/api/internal/" + url;

	if (typeof host !== "undefined") {
		host = host.endsWith("/") ? host.slice(0, -1) : host;
		url = `${host}${url}`;
	}

	return url;
}

export type RowWithMeta<T> = {
	data: T[];
	meta: {
		count: number;
	};
};

export type LateriteServerResponse<T = Record<string, any>, J extends unknown[] = []> = {
	status: number;
	message: string | null;
	error: string | null;
	data: Array<T & UnionToIntersection<J[number]>> | null;
};

// Helper type to convert a union to an intersection
export type UnionToIntersection<U> = (U extends any ? (k: U) => void : never) extends (k: infer I) => void ? I : never;
