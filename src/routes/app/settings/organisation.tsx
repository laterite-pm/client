// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import * as z from "zod";
import { Button } from "@/components/ui/button";
import { organisationFormOptions, organisationFormSchema, useOrganisationForm } from "@/components/settings/organisation/form";
import { GeneralCard } from "@/components/settings/organisation/general-card";
import { BrandingCard } from "@/components/settings/organisation/branding-card";
import { LoginCard } from "@/components/settings/organisation/login-card";
import { useAuth } from "@auth";
import { fetchSingle, sendServerRequest } from "@fetch";
import { getLargestImageUrl } from "@/lib/common/image";
import { Organisation } from "@/lib/common/server/entity-types";

export const Route = createFileRoute("/app/settings/organisation")({
	component: RouteComponent,
	loader: async ({ context }) => {
		return context.queryClient.query({
			queryKey: ["organisation", "settings"],
			queryFn: () => fetchSingle<Organisation>({ method: "GET", url: "/settings/organisation" }, context.auth),
			staleTime: "static"
		});
	},
	staticData: {
		crumb: "settings.organisation"
	}
});

function RouteComponent() {
	const auth = useAuth();
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const { data: organisation } = useSuspenseQuery({
		queryKey: ["organisation", "settings"],
		queryFn: () => fetchSingle<Organisation>({ method: "GET", url: "/settings/organisation" }, auth)
	});

	const defaultValues = useMemo<z.infer<typeof organisationFormSchema>>(
		() => ({
			name: organisation?.name ?? "",
			logo: organisation?.logo ? { url: auth.activeSession.host + getLargestImageUrl(organisation.logo.urls) } : null,
			logo_dark: organisation?.logo_dark ? { url: auth.activeSession.host + getLargestImageUrl(organisation.logo_dark.urls) } : null,
			favicon: organisation?.favicon ? { url: auth.activeSession.host + getLargestImageUrl(organisation.favicon.urls) } : null,
			default_theme: organisation?.default_theme ?? "default",
			auth_photos: (organisation?.auth_photos ?? []).map((photo) => ({
				url: auth.activeSession.host + (photo.urls.sm ?? getLargestImageUrl(photo.urls)),
				file_id: photo.file_id
			}))
		}),
		[]
	);

	const form = useOrganisationForm({
		...organisationFormOptions,
		defaultValues,
		onSubmit: async ({ value }) => {
			const formData = new FormData();
			formData.set("name", value.name);
			formData.set("default_theme", value.default_theme);

			if (value.logo?.blob) {
				formData.set("logo", value.logo.blob, "logo.png");
			} else if (!value.logo) {
				formData.set("remove_logo", "true");
			}

			if (value.logo_dark?.blob) {
				formData.set("logo_dark", value.logo_dark.blob, "logo-dark.png");
			} else if (!value.logo_dark) {
				formData.set("remove_logo_dark", "true");
			}

			if (value.favicon?.blob) {
				formData.set("favicon", value.favicon.blob, "favicon.png");
			} else if (!value.favicon) {
				formData.set("remove_favicon", "true");
			}

			for (const photo of value.auth_photos) {
				if (photo.blob) {
					formData.append("auth_photo", photo.blob, "auth-photo");
				}
			}

			const keptPhotoIds = value.auth_photos.map((photo) => photo.file_id);
			for (const photo of organisation?.auth_photos ?? []) {
				if (!keptPhotoIds.includes(photo.file_id)) {
					formData.append("remove_auth_photo", photo.file_id);
				}
			}

			const result = await sendServerRequest<Organisation, [], FormData>({ url: "/settings/organisation/update", method: "PUT", body: formData }, auth);

			const saved = result.isOk() ? result.value.data?.[0] : undefined;
			if (!saved) {
				console.error(result);
				toast.error(t("settings:organisation.error-toast"));
				return;
			}

			queryClient.setQueryData<Organisation | null>(["organisation", "settings"], saved);

		// The layout and the sign-in page show the public organisation.
		queryClient.invalidateQueries({ queryKey: ["organisation"], exact: true });

			// Keep showing the local previews, but drop the blobs so the next save doesn't upload them again.
			form.setFieldValue("logo", value.logo && { url: value.logo.url });
			form.setFieldValue("logo_dark", value.logo_dark && { url: value.logo_dark.url });
			form.setFieldValue("favicon", value.favicon && { url: value.favicon.url });

			// The saved photos are in the order of the form: the kept ones first, then the uploaded ones.
			form.setFieldValue(
				"auth_photos",
				saved.auth_photos.map((photo, index) => ({ url: value.auth_photos[index].url, file_id: photo.file_id }))
			);

			toast.success(t("settings:organisation.saved-toast"));
		}
	});

	return (
		<form
			className="flex w-full flex-col gap-4"
			onSubmit={(e) => {
				e.preventDefault();
				form.handleSubmit();
			}}
		>
			<GeneralCard form={form} />
			<BrandingCard form={form} />
			<LoginCard form={form} />

			<Button type="submit" className="self-start">
				{t("common:save")}
			</Button>
		</form>
	);
}
