// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState, type SubmitEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { z } from "zod";
import { apiHost } from "@/lib/common/api-host";

export const Route = createFileRoute("/invite/accept-email")({
	beforeLoad: ({ context }) => {
		if (context.auth.authenticated) throw redirect({ to: "/app", replace: true });
	},
	component: AcceptInvitePage
});

const apiUrl = `${apiHost}/api/internal/email-invitations`;

function AcceptInvitePage() {
	const { t } = useTranslation("users");
	const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
	const [email, setEmail] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [password, setPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");
	const [loading, setLoading] = useState(true);
	const [submitting, setSubmitting] = useState(false);
	const [complete, setComplete] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const registrationSchema = z
		.object({
			token: z.string().min(1, t("registration.invalid-link")),
			email: z.email({ error: t("registration.invalid-link") }),
			first_name: z.string().trim().min(1, t("registration.name-required")).max(50, t("registration.name-too-long")),
			last_name: z.string().trim().min(1, t("registration.name-required")).max(50, t("registration.name-too-long")),
			password: z.string().min(12, t("registration.password-too-short")).max(1024, t("registration.password-too-long")),
			password_confirmation: z.string()
		})
		.refine((data) => data.password === data.password_confirmation, {
			message: t("registration.password-mismatch"),
			path: ["password_confirmation"]
		})
		.transform(({ token, email, first_name, last_name, password }) => ({ token, email, first_name, last_name, password }));

	// Keep the invitation token out of the address bar and browser history.
	useEffect(() => {
		window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
	}, []);

	useEffect(() => {
		if (!token) {
			setError(t("registration.invalid-link"));
			setLoading(false);
			return;
		}

		const controller = new AbortController();

		async function validateInvitation() {
			try {
				const response = await fetch(`${apiUrl}/validate`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ token }),
					cache: "no-store",
					referrerPolicy: "no-referrer",
					signal: controller.signal
				});
				if (!response.ok) {
					setError(t("registration.invalid-link"));
					return;
				}
				const invitation: { email: string } = await response.json();
				setEmail(invitation.email);
			} catch {
				if (!controller.signal.aborted) setError(t("registration.error"));
			} finally {
				if (!controller.signal.aborted) setLoading(false);
			}
		}

		validateInvitation();
		return () => controller.abort();
	}, [token, t]);

	const submit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		const registration = registrationSchema.safeParse({
			token,
			email,
			first_name: firstName,
			last_name: lastName,
			password,
			password_confirmation: confirmation
		});
		if (!registration.success) {
			setError(registration.error.issues[0].message);
			return;
		}

		setError(null);
		setSubmitting(true);
		try {
			const response = await fetch(`${apiUrl}/accept`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(registration.data),
				cache: "no-store",
				referrerPolicy: "no-referrer"
			});
			if (!response.ok) {
				const result: { message?: string } = await response.json();
				setError(result.message ?? t("registration.error"));
				return;
			}
			setComplete(true);
		} catch {
			setError(t("registration.error"));
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div className="bg-background flex h-full w-full justify-center overflow-y-auto pt-[calc(3rem+env(safe-area-inset-top))] pr-[calc(1.5rem+env(safe-area-inset-right))] pb-[calc(3rem+env(safe-area-inset-bottom))] pl-[calc(1.5rem+env(safe-area-inset-left))]">
			<div className="my-auto w-full max-w-md space-y-6">
				<div className="space-y-2">
					<h1 className="text-2xl font-semibold tracking-tight">{t(complete ? "registration.success-title" : "registration.title")}</h1>
					<p className="text-foreground-muted text-sm">{t(complete ? "registration.success-description" : "registration.description")}</p>
				</div>

				{error && (
					<Alert variant="danger">
						<AlertTitle>{error}</AlertTitle>
					</Alert>
				)}

				{loading && <p>{t("loading")}</p>}

				{!loading && complete && <Button render={<Link to="/webauth/sign-in" />}>{t("registration.sign-in")}</Button>}

				{!loading && !complete && email && (
					<form onSubmit={submit} className="space-y-4">
						<div className="space-y-2">
							<Label htmlFor="registration-email">{t("invite.email-label")}</Label>
							<Input id="registration-email" type="email" autoComplete="email" value={email} readOnly required />
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="registration-first-name">{t("registration.first-name")}</Label>
								<Input
									id="registration-first-name"
									autoComplete="given-name"
									value={firstName}
									onChange={(event) => setFirstName(event.target.value)}
									required
									maxLength={50}
									disabled={submitting}
								/>
							</div>

							<div className="space-y-2">
								<Label htmlFor="registration-last-name">{t("registration.last-name")}</Label>
								<Input
									id="registration-last-name"
									autoComplete="family-name"
									value={lastName}
									onChange={(event) => setLastName(event.target.value)}
									required
									maxLength={50}
									disabled={submitting}
								/>
							</div>
						</div>

						<div className="space-y-2">
							<Label htmlFor="registration-password">{t("registration.password")}</Label>
							<Input
								id="registration-password"
								type="password"
								autoComplete="new-password"
								value={password}
								onChange={(event) => setPassword(event.target.value)}
								required
								minLength={12}
								maxLength={1024}
								disabled={submitting}
								aria-describedby="password-hint"
							/>

							<p id="password-hint" className="text-foreground-muted text-sm">
								{t("registration.password-hint")}
							</p>
						</div>

						<div className="space-y-2">
							<Label htmlFor="registration-confirmation">{t("registration.confirm-password")}</Label>
							<Input
								id="registration-confirmation"
								type="password"
								autoComplete="new-password"
								value={confirmation}
								onChange={(event) => setConfirmation(event.target.value)}
								required
								minLength={12}
								maxLength={1024}
								disabled={submitting}
							/>
						</div>

						<Button className="w-full" type="submit" loading={submitting}>
							{t("registration.submit")}
						</Button>
					</form>
				)}
			</div>
		</div>
	);
}
