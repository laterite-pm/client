// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { sendServerRequest } from "@fetch";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type Invite = {
	invite_association_type: "project";
	invite_associated_id: string;
	invite_status: string;
	invite_expires: string;
};

export const Route = createFileRoute("/invite/$invite_id")({
	errorComponent: InviteErrorComponent,
	loader: async ({ params, context }) => {
		const result = await sendServerRequest<Invite>(
			{
				url: `/invites/${params.invite_id}/accept`,
				method: "POST"
			},
			context.auth
		);

		return result.match(
			(response) => {
				const invite = response.data?.[0];

				if (invite?.invite_association_type === "project") {
					throw redirect({
						to: "/app/projects/$project_id",
						params: { project_id: invite.invite_associated_id },
						replace: true
					});
				}

				throw new Error("Unable to open this invite");
			},
			(err) => {
				if (err.error === "invite-not-found") {
					throw new Error("invite-not-found");
				}

				throw new Error("Unable to open this invite");
			}
		);
	}
});

function InviteErrorComponent({ error }: { error: unknown }) {
	const navigate = useNavigate();
	const { t } = useTranslation();
	const isNotFound = error instanceof Error && error.message === "invite-not-found";

	return (
		<AlertDialog open>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{isNotFound ? t("projects:accept.invalid-title") : t("projects:accept.error-title")}</AlertDialogTitle>
					<AlertDialogDescription>
						{isNotFound ? t("projects:accept.invalid-description") : t("projects:accept.error-description")}
					</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogAction onClick={() => navigate({ to: "/app" })}>{t("projects:accept.back-home")}</AlertDialogAction>
			</AlertDialogContent>
		</AlertDialog>
	);
}
