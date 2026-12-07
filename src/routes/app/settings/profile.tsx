// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { useAuth } from "@auth";
import { useForm } from "@tanstack/react-form";
import { toast } from "sonner";
import * as z from "zod";
import { UserAvatarRaw } from "@/components/ui/avatar";
import { Mail } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardContent, CardFooter } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { useSuspenseQuery } from "@tanstack/react-query";
import { sendServerRequest } from "@fetch";
import { useMemo } from "react";
import { extractObjectDiff } from "@/lib/common/object";
import { User } from "@/lib/common/server/entity-types";
import { meQueryOptions } from "@/lib/common/permission";

export const Route = createFileRoute("/app/settings/profile")({
	component: RouteComponent,
	loader: async ({ context }) => {
		return context.queryClient.query({ ...meQueryOptions(context.auth), staleTime: "static" });
	},
	staticData: {
		crumb: "settings.profile"
	}
});

const formSchema = z.object({
	first_name: z.string(),
	last_name: z.string()
});

function RouteComponent() {
	const auth = useAuth();
	const { t } = useTranslation();
	const { activeSession } = useAuth();
	const { data: me } = useSuspenseQuery(meQueryOptions(auth));
	const defaultValues = useMemo<z.infer<typeof formSchema>>(
		() => ({
			first_name: me?.first_name ?? "",
			last_name: me?.last_name ?? ""
		}),
		[]
	);

	const form = useForm({
		defaultValues,
		validators: {
			onSubmit: formSchema
		},
		onSubmit: async ({ value }) => {
			const r = await sendServerRequest<User, [], Partial<User>>(
				{
					url: `/auth/me/update`,
					method: "PUT",
					body: extractObjectDiff<Partial<User>>(defaultValues, value)
				},
				auth
			);

			r.match(
				() => {
					toast.success(t("settings:profile.saved-toast"));
				},
				(err) => {
					console.error(err);
					toast.error(t("settings:profile.error-toast"));
				}
			);
		}
	});

	return (
		<Card className="w-full">
			<CardHeader className="flex flex-row items-center gap-6">
				<UserAvatarRaw className="size-20 text-3xl" displayName={activeSession?.display_name} user_id={activeSession?.user_id} />

				<div className="flex flex-col gap-1">
					<p className="text-3xl font-bold">{activeSession?.display_name}</p>
					<Badge variant="gray" className="flex items-center gap-1">
						<Mail size={14} /> {activeSession?.email}
					</Badge>
				</div>
			</CardHeader>

			<form
				id="settings-profile-form"
				className="max-w-200"
				onSubmit={(e) => {
					e.preventDefault();
					form.handleSubmit();
				}}
			>
				<CardContent>
					<FieldGroup>
						<div className="grid grid-cols-2 gap-4">
							<form.Field
								name="first_name"
								children={(field) => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
									return (
										<Field data-invalid={isInvalid}>
											<FieldLabel htmlFor={field.name}>{t("common:firstname")}</FieldLabel>
											<Input
												id={field.name}
												name={field.name}
												value={field.state.value}
												onBlur={field.handleBlur}
												onChange={(e) => field.handleChange(e.target.value)}
												aria-invalid={isInvalid}
												placeholder={t("common:firstname")}
												autoComplete="off"
											/>
											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									);
								}}
							/>
							<form.Field
								name="last_name"
								children={(field) => {
									const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
									return (
										<Field data-invalid={isInvalid}>
											<FieldLabel htmlFor={field.name}>{t("common:lastname")}</FieldLabel>
											<Input
												id={field.name}
												name={field.name}
												value={field.state.value}
												onBlur={field.handleBlur}
												onChange={(e) => field.handleChange(e.target.value)}
												aria-invalid={isInvalid}
												placeholder={t("common:lastname")}
												autoComplete="off"
											/>
											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									);
								}}
							/>
						</div>
					</FieldGroup>
				</CardContent>

				<CardFooter>
					<Field orientation="horizontal">
						<Button type="submit">{t("common:save")}</Button>
					</Field>
				</CardFooter>
			</form>
		</Card>
	);
}
