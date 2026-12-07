// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFormHook, createFormHookContexts, formOptions } from "@tanstack/react-form";
import * as z from "zod";

// `blob` is only set for a newly cropped image that still has to be uploaded.
const imageSchema = z.object({ url: z.string(), blob: z.instanceof(Blob).optional() }).nullable();

export const organisationFormSchema = z.object({
	name: z.string().trim().min(1),
	logo: imageSchema,
	logo_dark: imageSchema,
	favicon: imageSchema,
	default_theme: z.string(),
	// `file_id` is only set for a photo that is already saved, `blob` for one that still has to be uploaded.
	auth_photos: z.array(z.object({ url: z.string(), file_id: z.string().optional(), blob: z.instanceof(Blob).optional() }))
});

// Shared by the route and its cards, so `withForm` can type the form each card receives.
export const organisationFormOptions = formOptions({
	defaultValues: { name: "", logo: null, logo_dark: null, favicon: null, default_theme: "default", auth_photos: [] } as z.infer<typeof organisationFormSchema>,
	validators: {
		onSubmit: organisationFormSchema
	}
});

const { fieldContext, formContext } = createFormHookContexts();

export const { useAppForm: useOrganisationForm, withForm: withOrganisationForm } = createFormHook({
	fieldContext,
	formContext,
	fieldComponents: {},
	formComponents: {}
});
