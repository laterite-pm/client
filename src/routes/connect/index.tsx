// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@radix-ui/react-label";
import { z } from "zod";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { LogicalSize } from "@tauri-apps/api/dpi";
import { AlertCircle } from "lucide-react";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { useAuth } from "@auth";
import { SsoButtons } from "@/components/auth/ssoButtons";
import { isTauri } from "@/lib/common/platform";

export const dbConnectionSchema = z.object({
	host: z.string().nonempty(),
	email: z.string().nonempty(),
	password: z.string().nonempty()
});

export type DbCredentials = z.infer<typeof dbConnectionSchema>;

export const Route = createFileRoute("/connect/")({
	component: RouteComponent
});

export type Tokens = {
	access_token: string;
	refresh_token: string;
};

function RouteComponent() {
	const { t } = useTranslation("auth");
	const { signIn } = useAuth();
	const [host, setHost] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [error, setError] = useState<string | null>(null);
	const [submitLoading, setSubmitLoading] = useState(false);
	const [ssoHost, setSsoHost] = useState<string>();
	const content = useRef<HTMLDivElement>(null);

	// The window cannot be resized by hand, so it follows the height of the form, which changes
	// with an error and with the server's sign-in options.
	useEffect(() => {
		const element = content.current;
		if (!isTauri || !element) return;

		const observer = new ResizeObserver(() => {
			// Measured from the top of the window, which includes the titlebar above the form.
			getCurrentWindow().setSize(new LogicalSize(350, Math.ceil(element.getBoundingClientRect().bottom)));
		});
		observer.observe(element);

		return () => observer.disconnect();
	}, []);

	// The server's sign-in options are only looked up once the URL has stopped changing.
	useEffect(() => {
		const timeout = setTimeout(() => {
			const trimmed = host.trim().replace(/\/+$/, "");
			setSsoHost(/^https?:\/\/./.test(trimmed) ? trimmed : undefined);
		}, 400);

		return () => clearTimeout(timeout);
	}, [host]);

	const submit = async () => {
		setSubmitLoading(true);
		const parsed = dbConnectionSchema.safeParse({
			host: host,
			email: email,
			password: password
		});

		if (parsed.success === true) {
			const params = new URLSearchParams();
			params.append("email", parsed.data.email);
			params.append("password", parsed.data.password);

			if (parsed.data.host[parsed.data.host.length - 1] === "/") {
				parsed.data.host = parsed.data.host.slice(0, -1);
			}

			const r = await signIn({
				host: parsed.data.host,
				email: parsed.data.email,
				password: parsed.data.password
			}).catch((e) => {
				console.error(e);
				return t("error.unexpected-error");
			});

			if (r !== true) {
				setError(r);
				setSubmitLoading(false);
				return;
			}
		} else {
			console.error(parsed.error);
			setSubmitLoading(false);
		}
	};

	return (
		<div
			ref={content}
			onKeyDown={(e) => {
				if (e.key === "Enter") {
					submit();
				}
			}}
			className="flex w-full flex-col self-start p-8"
		>
			<div className="mb-10">
				<h2 className="mb-1 text-xl font-bold">{t("new-connection.title")}</h2>
				<span className="text-muted-foreground">{t("new-connection.description")}</span>
			</div>

			<div className="flex flex-col gap-3">
				{error && (
					<Alert variant="danger">
						<AlertCircle />
						<AlertTitle>{error}</AlertTitle>
					</Alert>
				)}

				<div className="space-y-1">
					<Label htmlFor="url">{t("url")}</Label>
					<Input id="url" placeholder="https://hosted.laterite.app" className="w-full" value={host} onChange={(e) => setHost(e.target.value)} />
				</div>
				<div className="space-y-1">
					<Label htmlFor="email">{t("email")}</Label>
					<Input className="w-full" id="email" value={email} onChange={(e) => setEmail(e.target.value)} />
				</div>
				<div className="space-y-1">
					<Label htmlFor="password">{t("password")}</Label>
					<Input className="w-full" id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
				</div>
			</div>

			<Button onClick={submit} className="mt-10" loading={submitLoading}>
				{t("sign-in")}
			</Button>

			<div className="mt-4 empty:mt-0">
				<SsoButtons host={ssoHost} onError={setError} />
			</div>
		</div>
	);
}
