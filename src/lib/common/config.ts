// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";

export type Config = {
	projects: {
		allow_public_projects: boolean;
		trash_retention_days: number;
	};
};

export function useConfig(): Partial<Config> {
	const auth = useAuth();
	const { data } = useQuery({
		queryKey: ["config", auth.activeSession?.host],
		queryFn: () => fetchSingle<Config>({ method: "GET", url: "/config" }, auth),
		enabled: auth.authenticated === true,
		staleTime: Infinity,
		gcTime: Infinity
	});

	return data ?? {};
}
