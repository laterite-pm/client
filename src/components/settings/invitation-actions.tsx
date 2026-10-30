// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { MoreHorizontal, RefreshCw, Trash } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

interface InvitationActionsProps {
	invitationId: string;
	email: string;
}

export const InvitationActions: React.FC<InvitationActionsProps> = ({ invitationId, email }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

	const resend = useMutation({
		mutationFn: async () => {
			const r = await sendServerRequest({ method: "POST", url: `/email-invitations/${invitationId}/resend` }, auth);
			r.match(
				() => undefined,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			toast.success(t("users:invitation.resend-toast"));
			queryClient.invalidateQueries({ queryKey: ["users"] });
		},
		onError: (err: LateriteServerResponse) => {
			if (err.error === "risk-blocked") {
				toast.error(t("common:error.risk-blocked"));
			} else {
				toast.error(err.message ?? t("users:invitation.resend-error-toast"));
			}
		}
	});

	const cancel = useMutation({
		mutationFn: async () => {
			const r = await sendServerRequest({ method: "DELETE", url: `/email-invitations/${invitationId}` }, auth);
			r.match(
				() => undefined,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			toast.success(t("users:invitation.cancel-toast"));
			setConfirmCancelOpen(false);
			queryClient.invalidateQueries({ queryKey: ["users"] });
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? t("users:invitation.cancel-error-toast"));
		}
	});

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="ghost-muted" size="icon" aria-label={t("users:invitation.actions")}>
						<MoreHorizontal />
					</Button>
				</DropdownMenuTrigger>

				<DropdownMenuContent align="end" className="min-w-50">
					<DropdownMenuItem disabled={resend.isPending} onClick={() => resend.mutate()}>
						<RefreshCw />
						{t("users:invitation.resend")}
					</DropdownMenuItem>

					<DropdownMenuItem variant="destructive" onClick={() => setConfirmCancelOpen(true)}>
						<Trash />
						{t("users:invitation.cancel")}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>

			<AlertDialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("users:invitation.cancel-title")}</AlertDialogTitle>
						<AlertDialogDescription>{t("users:invitation.cancel-description", { email })}</AlertDialogDescription>
					</AlertDialogHeader>

					<AlertDialogFooter>
						<AlertDialogCancel>{t("users:invitation.keep")}</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							disabled={cancel.isPending}
							onClick={(event) => {
								event.preventDefault();
								cancel.mutate();
							}}
						>
							{t("users:invitation.cancel-confirm")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
};
