// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { useTheme } from "@/context/theme";
import { Image } from "@/components/ui/Image";
import { Organisation } from "@/lib/common/server/entity-types";
import { apiHost } from "@/lib/common/api-host";

export const Route = createFileRoute("/webauth")({
	component: RouteComponent
});

type PexelsPhoto = {
	alt: string;
	avg_color: string;
	photographer: string;
	photographer_url: string;
	src: { large2x: string };
};

function RouteComponent() {
	const auth = useAuth();
	const { themeType } = useTheme();
	const { data: organisation } = useQuery({
		queryKey: ["organisation"],
		queryFn: () => fetchSingle<Organisation>({ method: "GET", url: "/settings/organisation" }, auth)
	});

	// A newly uploaded photo has no variants while it is still being processed.
	const authPhoto = useMemo(() => {
		const photos = (organisation?.auth_photos ?? []).filter((photo) => photo.urls.lg);

		return photos[Math.floor(Math.random() * photos.length)];
	}, [organisation]);

	const { data: photo } = useQuery({
		queryKey: ["webauth-photo"],
		queryFn: async () => {
			const response = await fetch("https://api.pexels.com/v1/search?query=abstract%20shapes&orientation=portrait&per_page=40", {
				headers: { Authorization: import.meta.env.VITE_PEXELS_API_KEY }
			});

			if (!response.ok) throw new Error(`Pexels request failed with status ${response.status}`);

			const { photos }: { photos: PexelsPhoto[] } = await response.json();
			return photos[Math.floor(Math.random() * photos.length)] ?? null;
		},

		enabled: !!import.meta.env.VITE_PEXELS_API_KEY && !!organisation && !authPhoto,
		staleTime: Infinity
	});

	const logoImage = themeType === "dark" && organisation?.logo_dark ? "logo-dark" : "logo";
	const logo = logoImage === "logo-dark" ? organisation?.logo_dark : organisation?.logo;
	const logoReady = !!logo && Object.keys(logo.urls).length > 0;

	return (
		<div className="bg-background grid min-h-screen w-full lg:grid-cols-2">
			<div className="flex items-center justify-center px-6 py-12">
				<div className="w-full max-w-sm">
					<div className="mb-10 flex h-10 items-center">
						{logoReady ? (
							<img
								src={`${apiHost}/api/public/organisation/${logoImage}?variant=lg&v=${logo.file_id}`}
								alt={organisation?.name ?? ""}
								className="h-full w-40 object-contain object-left"
							/>
						) : (
							<span className="text-foreground text-lg font-semibold tracking-tight">{organisation?.name}</span>
						)}
					</div>

					<Outlet />
				</div>
			</div>

			<div className="relative hidden lg:block">
				<div className="bg-background-surface absolute inset-4 overflow-hidden rounded-2xl" style={{ backgroundColor: authPhoto ? undefined : photo?.avg_color }}>
					{authPhoto && <Image file={authPhoto} size="lg" containerClassName="size-full" imgClassName="size-full object-cover" />}

					{!authPhoto && photo && (
						<>
							<img src={photo.src.large2x} alt={photo.alt} className="size-full object-cover" />

							<a
								href={photo.photographer_url}
								target="_blank"
								rel="noreferrer"
								className="bg-background/80 text-foreground absolute bottom-4 left-4 rounded-md px-2 py-1 text-xs backdrop-blur hover:underline"
							>
								Photo by {photo.photographer} on Pexels
							</a>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
