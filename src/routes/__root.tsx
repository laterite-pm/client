// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import "../styles/main.css";
import { Outlet, createRootRouteWithContext } from "@tanstack/react-router";
import { titlebarHeight, isTauri, isMacOS } from "@/lib/common/platform";
import { Toaster } from "@/components/ui/sonner";
import { AuthContext, useAuth } from "@auth";
import { SignInCard } from "@/components/auth/signInCard";
import { useLocation } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { GlobalDialogs } from "@/components/layout/global-dialogs";
import { QueryClient, useQuery } from "@tanstack/react-query";
import { meQueryOptions } from "@/lib/common/permission";
import { fetchSingle } from "@fetch";
import { OrganisationBranding } from "@/lib/common/server/entity-types";
import { apiHost } from "@/lib/common/api-host";

interface MyRouterContext {
	auth: AuthContext;
	queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
	component: RootComponent,
	onError: (err) => {
		console.error("root err:", err);
	}
});

function RootComponent() {
	const { pathname } = useLocation();
	const auth = useAuth();
	const [Titlebar, setTitlebar] = useState<React.ComponentType | null>(null);

	// Global permissions are snapshotted into the session at sign-in. Keep them in sync with
	// the server while signed in so role changes apply without logging out and back in.
	const { data: me } = useQuery({ ...meQueryOptions(auth), enabled: auth.authenticated === true });
	useEffect(() => {
		if (me?.permissions) auth.setPermissions(me.permissions);
	}, [me?.permissions]);

	const { data: organisation } = useQuery({
		queryKey: ["organisation"],
		queryFn: () => fetchSingle<OrganisationBranding>({ method: "GET", url: "/public/organisation" }, auth),
		enabled: !isTauri
	});
	useEffect(() => {
		const faviconLink = document.querySelector("link[rel='icon']")!;
		if (!organisation?.favicon) {
			faviconLink.setAttribute("href", "/laterite-icon-colored.svg");
			return;
		}

		// No variants while a newly uploaded favicon is still being processed; keep the current one until then.
		if (Object.keys(organisation.favicon.urls).length === 0) return;

		const faviconUrl = `${apiHost}/api/public/organisation/favicon?variant=`;
		faviconLink.setAttribute("href", `${faviconUrl}thumb&v=${organisation.favicon.file_id}`);

		// iOS reads the touch icon when the app is added to the home screen.
		const touchIconLink = document.createElement("link");
		touchIconLink.rel = "apple-touch-icon";
		touchIconLink.href = `${faviconUrl}lg&v=${organisation.favicon.file_id}`;
		document.head.append(touchIconLink);

		// Android reads icons from the manifest, which has to be generated to point at the organisation favicon.
		const manifestUrl = URL.createObjectURL(
			new Blob(
				[
					JSON.stringify({
						name: "Laterite",
						short_name: "Laterite",
						start_url: `${window.location.origin}/`,
						scope: `${window.location.origin}/`,
						display: "standalone",
						background_color: "#ffffff",
						theme_color: "#ffffff",
						icons: [{ src: `${faviconUrl}lg&v=${organisation.favicon.file_id}`, sizes: "any", type: "image/png", purpose: "any" }]
					})
				],
				{ type: "application/manifest+json" }
			)
		);
		const manifestLink = document.createElement("link");
		manifestLink.rel = "manifest";
		manifestLink.href = manifestUrl;
		document.head.append(manifestLink);

		return () => {
			touchIconLink.remove();
			manifestLink.remove();
			URL.revokeObjectURL(manifestUrl);
		};
	}, [organisation?.favicon]);

	useEffect(() => {
		document.title = organisation?.name ? `Laterite | ${organisation.name}` : "Laterite";
	}, [organisation?.name]);

	const shouldShowSignInCard = useMemo(() => {
		if (pathname === "/invite/accept-email") return false;
		if (isTauri) {
			if (pathname !== "/connect") return true;
		} else {
			if (!pathname.includes("webauth")) return true;
		}

		return false;
	}, [pathname]);

	// The titlebar is not rendered on initial load, takes a bit. Fix that like @auth and @fetch are dynamically imported
	useEffect(() => {
		if (isTauri) {
			import("@/components/layout/titlebar").then((module) => {
				setTitlebar(() => module.default);
			});
		}
	}, [isTauri]);

	return (
		<>
			<div className="relative h-screen select-none">
				{isTauri && (Titlebar ? <Titlebar /> : <div className={isMacOS ? "h-8" : "h-9"} />)}

				<main className="flex w-full" style={{ height: !isTauri ? "100vh" : `calc(100vh - (var(--spacing) * ${titlebarHeight}))` }}>
					<Outlet />
				</main>

				{pathname !== "/connect" && <Toaster />}
			</div>

			{shouldShowSignInCard && <SignInCard />}
			<GlobalDialogs />
		</>
	);
}
