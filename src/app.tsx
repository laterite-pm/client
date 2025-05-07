// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createRouter, RouterProvider } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { SidebarProvider } from "@/context/sidebar";
import { DialogProvider } from "@/context/dialog";
import { useAuth } from "@auth";
import { useQueryClient } from "@tanstack/react-query";
import { UsersProvider } from "./context/users";
import { NotificationsProvider } from "./context/notifications";
import { Loader } from "@/components/ui/loader";

export const router = createRouter({
	routeTree,
	context: {
		queryClient: undefined!,
		auth: undefined!
	},
	defaultPendingComponent: () => (
		<div className="bg-background absolute flex h-full w-full items-center justify-center backdrop-blur-[2px]">
			<Loader />
		</div>
	),

	defaultPreload: "intent",
	// Since we"re using React Query, we don"t want loader calls to ever be stale
	// This will ensure that the loader is always called when the route is preloaded or visited
	defaultPreloadStaleTime: 0,
	scrollRestoration: true
});

// Register the router instance for type safety
declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
	interface StaticDataRouteOption {
		/**
		 * Translation key for the breadcrumb label of this route.
		 * When omitted, no breadcrumb is rendered for this route.
		 */
		crumb?: string;
	}
}

export function App() {
	const auth = useAuth();
	const queryClient = useQueryClient();

	return (
		<DialogProvider>
			<SidebarProvider>
				<UsersProvider>
					<NotificationsProvider>
						<RouterProvider router={router} context={{ auth, queryClient }} />
					</NotificationsProvider>
				</UsersProvider>
			</SidebarProvider>
		</DialogProvider>
	);
}
