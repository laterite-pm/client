// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useMemo, useRef } from "react";
import { QueryClient, QueryCache, QueryClientProvider } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

export const QueryProvider = ({ children }: { children: React.ReactNode }) => {
	const { setAuthenticated } = useAuth();
	const setAuthenticatedRef = useRef(setAuthenticated);

	// Keep ref updated with the latest function
	setAuthenticatedRef.current = setAuthenticated;

	const queryClient = useMemo(
		() =>
			new QueryClient({
				queryCache: new QueryCache({
					onError: (err: Error) => {
						console.error("Query Error:", err);
						const error = err as unknown as LateriteServerResponse;

						if (error?.status === 401) {
							setAuthenticatedRef.current(false);
						} else if (error.error !== "insufficient-permissions") {
							toast.error(error.message);
						}
					}
				})
			}),
		[]
	);

	return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
};
