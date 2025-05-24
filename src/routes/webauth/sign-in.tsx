// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { AlertCircle, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { SsoButtons } from "@/components/auth/ssoButtons";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/webauth/sign-in")({
	component: RouteComponent,
	validateSearch: z.object({
		// Only allow app-relative paths so the sign-in page cannot redirect to another site.
		redirect: z
			.string()
			.regex(/^\/(?!\/)/)
			.optional()
			.catch(undefined),
		// Set by the server when a single sign-on attempt fails.
		sso_error: z.string().optional().catch(undefined)
	}).parse
});

const ssoErrors = [
	"sso-disabled",
	"sso-cancelled",
	"sso-invalid-state",
	"sso-unknown-account",
	"sso-not-linked",
	"google-domain-not-allowed",
	"google-email-unverified",
	"google-sso-required",
	"github-email-unverified",
	"user-blocked",
	"risk-blocked"
];

export const webAuthSignInSchema = z.object({
	email: z.string().nonempty(),
	password: z.string().nonempty()
});

function RouteComponent() {
	const { t } = useTranslation("auth");
	const { signIn, signInWithSso, authenticated } = useAuth();
	const { redirect, sso_error } = Route.useSearch();
	const navigate = useNavigate();
	const [error, setError] = useState<string | null>(null);
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [submitLoading, setSubmitLoading] = useState(false);
	const [pendingOpen, setPendingOpen] = useState(false);
	const [ssoCode] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("sso_code"));
	const [ssoExchanging, setSsoExchanging] = useState(ssoCode !== null);
	const ssoHandled = useRef(false);

	// Picks up the outcome of a single sign-on attempt, then drops it from the URL so a reload does not repeat it.
	useEffect(() => {
		if (ssoHandled.current) return;
		ssoHandled.current = true;

		if (ssoCode) {
			navigate({ to: "/webauth/sign-in", search: { redirect }, replace: true });
			signInWithSso({ code: ssoCode, redirectAfterLogin: false }).then((result) => {
				if (result !== true) setError(result);
				setSsoExchanging(false);
			});
			return;
		}

		if (!sso_error) return;

		if (sso_error === "user-pending") setPendingOpen(true);
		else setError(t(ssoErrors.includes(sso_error) ? `error.${sso_error}` : "error.sso-failed"));

		navigate({ to: "/webauth/sign-in", search: { redirect }, replace: true });
	}, []);

	const clearError = () => {
		if (error) setError(null);
	};

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		if (submitLoading) return;

		const parsed = webAuthSignInSchema.safeParse({ email, password });
		if (!parsed.success) {
			console.error(parsed.error);
			return;
		}

		setError(null);
		setSubmitLoading(true);
		const result = await signIn({ email: parsed.data.email, password: parsed.data.password, redirectAfterLogin: false });
		if (result !== true) {
			setError(result);
			setSubmitLoading(false);
		}
	};

	// Navigate only after the new session has rendered, so route loaders get the updated auth context.
	// An expired session still counts as authenticated here, so wait for a single sign-on code to be traded first.
	useEffect(() => {
		if (!authenticated || ssoExchanging) return;

		if (redirect) navigate({ href: redirect });
		else navigate({ to: "/app" });
	}, [authenticated, ssoExchanging]);

	return (
		<form onSubmit={submit} noValidate>
			<div className="mb-8 space-y-2">
				<h1 className="text-foreground text-2xl font-semibold tracking-tight">{t("sign-in")}</h1>
				<p className="text-foreground-muted text-sm">{t("sign-in-description")}</p>
			</div>

			<div className="space-y-4">
				{error && (
					<Alert variant="danger">
						<AlertCircle />
						<AlertTitle>{error}</AlertTitle>
					</Alert>
				)}

				<div className="space-y-2">
					<Label htmlFor="email">{t("email")}</Label>
					<InputGroup>
						<InputGroupAddon>
							<Mail />
						</InputGroupAddon>
						<InputGroupInput
							id="email"
							type="email"
							autoComplete="email"
							autoFocus
							placeholder="name@laterite.app"
							value={email}
							onChange={(e) => {
								setEmail(e.target.value);
								clearError();
							}}
							disabled={submitLoading}
							required
						/>
					</InputGroup>
				</div>

				<div className="space-y-2">
					<div className="flex items-center justify-between">
						<Label htmlFor="password">{t("password")}</Label>
						<Link to="/webauth/sign-in" tabIndex={-1} className="text-primary text-sm font-medium hover:underline">
							{t("forgot-password")}
						</Link>
					</div>

					<InputGroup>
						<InputGroupAddon>
							<Lock />
						</InputGroupAddon>

						<InputGroupInput
							id="password"
							type={showPassword ? "text" : "password"}
							autoComplete="current-password"
							value={password}
							onChange={(e) => {
								setPassword(e.target.value);
								clearError();
							}}
							disabled={submitLoading}
							required
						/>

						<InputGroupAddon align="inline-end">
							<InputGroupButton
								size="icon-sm"
								tabIndex={-1}
								aria-label={showPassword ? "Hide password" : "Show password"}
								onClick={() => setShowPassword((v) => !v)}
								disabled={submitLoading}
							>
								{showPassword ? <EyeOff /> : <Eye />}
							</InputGroupButton>
						</InputGroupAddon>
					</InputGroup>
				</div>
			</div>

			<div className="mt-6 space-y-4">
				<Button className="w-full" size="lg" type="submit" loading={submitLoading || ssoExchanging} disabled={email.length === 0 || password.length === 0 || submitLoading || ssoExchanging}>
					{t("sign-in")}
				</Button>

				<SsoButtons redirect={redirect} />
			</div>

			<Dialog open={pendingOpen} onOpenChange={setPendingOpen}>
				<DialogContent className="sm:max-w-sm" showCloseButton={false}>
					<DialogHeader>
						<DialogTitle>{t("pending.title")}</DialogTitle>
						<DialogDescription>{t("pending.description")}</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button type="button" onClick={() => setPendingOpen(false)}>
							{t("pending.close")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</form>
	);
}
