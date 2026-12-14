// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Input } from "@/components/ui/input";
import { Label } from "@radix-ui/react-label";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { initials } from "@/lib/common/utils";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useGlobalDialog } from "@/context/dialog";
import { SsoButtons } from "@/components/auth/ssoButtons";
import { router } from "@/app";

export const SignInCard = () => {
	const { t } = useTranslation("auth");
	const { authenticated, activeSession, signIn } = useAuth();
	const { openAccountSwitcher } = useGlobalDialog();
	const [error, setError] = useState("");
	const [password, setPassword] = useState("");
	const [submitLoading, setSubmitLoading] = useState(false);
	const inputRef = useRef<HTMLInputElement>(null);

	const submit = useCallback(async () => {
		setSubmitLoading(true);
		const r = await signIn({
			host: activeSession?.host,
			email: activeSession?.email ?? "",
			password,
			redirectAfterLogin: false
		});

		if (r !== true) {
			if (r === "invalid-password") setError(t("error.invalid-password"));
			else setError(r ?? "");
			setSubmitLoading(false);
			return;
		}

		setError("");
		setPassword("");

		setSubmitLoading(false);
	}, [password, activeSession]);

	useEffect(() => {
		inputRef.current?.focus();
	}, []);

	return (
		<Dialog open={!authenticated} onOpenChange={() => {}}>
			<DialogContent className="sm:max-w-sm" showCloseButton={false}>
				<DialogTitle className="sr-only">{t("session-expired.title")}</DialogTitle>

				<div className="mb-10 max-w-80">
					<p className="text-2xl font-bold">{t("session-expired.title")}</p>
					<p>{t("session-expired.description")}</p>
				</div>

				{error && (
					<Alert variant="danger">
						<AlertCircle />
						<AlertTitle>{error}</AlertTitle>
					</Alert>
				)}

				<div className="hover:border-primary flex items-center gap-4 rounded-xl border p-2 transition-all" onClick={openAccountSwitcher}>
					<Avatar className="h-15 w-15">
						<AvatarFallback>{initials(activeSession?.display_name ?? "")}</AvatarFallback>
					</Avatar>

					<div className="flex flex-col">
						<p className="text-xl font-bold">{activeSession?.display_name}</p>
						<p className="text-foreground text-sm">{activeSession?.host}</p>
					</div>
				</div>

				<div className="flex flex-col gap-3">
					<div className="space-y-1">
						<Label htmlFor="password">{t("password")}</Label>
						<Input
							ref={inputRef}
							className="w-full"
							id="password"
							type="password"
							value={password}
							onChange={(e) => setPassword(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									submit();
								}
							}}
						/>
					</div>
				</div>

				<Button onClick={submit} className="mt-10 w-full" loading={submitLoading}>
					{t("sign-in")}
				</Button>

				<SsoButtons redirect={router.state.location.href} host={activeSession?.host} redirectAfterLogin={false} onError={setError} />
			</DialogContent>
		</Dialog>
	);
};
