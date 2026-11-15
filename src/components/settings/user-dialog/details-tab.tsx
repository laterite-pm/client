// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ban, Copy } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { fetchSingle, sendServerRequest } from "@fetch";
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
import { UserAvatarRaw } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/common/dates";
import { User } from "@/lib/common/server/entity-types";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { cn } from "@/lib/common/utils";

interface DetailsTabProps {
	userId: string;
	canBlock: boolean;
	onSaved: () => void;
}

export const DetailsTab: React.FC<DetailsTabProps> = ({ userId, canBlock, onSaved }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [confirmOpen, setConfirmOpen] = useState(false);

	const { data: user } = useQuery({
		queryKey: ["users", "details", userId],
		queryFn: () =>
			fetchSingle<Omit<User, "user_id" | "permissions">>(
				{
					method: "GET",
					url: `/users/${userId}/query`,
					params: { columns: ["email", "first_name", "last_name", "user_status", "user_created", "user_last_login"] }
				},
				auth
			)
	});

	const blocked = user?.user_status === "blocked";

	const approve = useMutation({
		mutationFn: async () => {
			const response = await sendServerRequest({ method: "POST", url: `/users/${userId}/approve` }, auth);
			if (response.isErr()) {
				throw response.error;
			}
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["users"] });
			toast.success(t("users:dialog.approve-success"));
			onSaved();
		},
		onError: (error: LateriteServerResponse) => {
			toast.error(error.message ?? t("users:dialog.approve-error"));
		}
	});

	const setBlocked = useMutation({
		mutationFn: async () => {
			const response = await sendServerRequest({ method: "POST", url: `/users/${userId}/${blocked ? "unblock" : "block"}` }, auth);
			if (response.isErr()) {
				throw response.error;
			}
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["users"] });
			toast.success(t(blocked ? "users:dialog.unblock-success" : "users:dialog.block-success"));
			onSaved();
		},
		onError: (error: LateriteServerResponse) => {
			toast.error(error.message ?? t(blocked ? "users:dialog.unblock-error" : "users:dialog.block-error"));
		}
	});

	if (!user) {
		return <div className="text-muted-foreground flex h-24 items-center justify-center text-sm">{t("users:loading")}</div>;
	}

	return (
		<div className="min-h-0 flex-1 space-y-4 overflow-y-auto pt-2">
			<div className="flex items-center gap-4">
				<UserAvatarRaw className="size-14 text-lg" user_id={userId} first_name={user.first_name} last_name={user.last_name} />

				<div className="min-w-0 flex-1">
					<p className="truncate text-lg leading-tight font-semibold">
						{user.first_name} {user.last_name}
					</p>
					<div className="flex items-center gap-1">
						<span className="text-muted-foreground truncate text-sm">{user.email}</span>
						<Button
							variant="ghost-muted"
							size="icon-sm"
							icon={Copy}
							aria-label={t("users:dialog.details-copy-email")}
							onClick={() =>
								navigator.clipboard.writeText(user.email).then(
									() => toast.success(t("users:dialog.details-copied")),
									() => toast.error(t("users:dialog.details-copy-failed"))
								)
							}
						/>
					</div>
				</div>

				<Badge className="capitalize" variant={blocked ? "danger" : user.user_status === "active" ? "success" : user.user_status === "pending" ? "warning" : "gray"}>
					{user.user_status}
				</Badge>
			</div>

			<dl className="bg-background-surface divide-y rounded-xl border text-sm">
				<div className="flex min-h-11 items-center justify-between gap-4 py-1 pr-2 pl-4">
					<dt className="text-muted-foreground shrink-0">{t("users:dialog.details-user-id")}</dt>
					<dd className="flex min-w-0 items-center gap-1">
						<span className="truncate font-mono text-xs">{userId}</span>
						<Button
							variant="ghost-muted"
							size="icon-sm"
							icon={Copy}
							aria-label={t("users:dialog.details-copy-user-id")}
							onClick={() =>
								navigator.clipboard.writeText(userId).then(
									() => toast.success(t("users:dialog.details-copied")),
									() => toast.error(t("users:dialog.details-copy-failed"))
								)
							}
						/>
					</dd>
				</div>
				<div className="flex min-h-11 items-center justify-between gap-4 px-4 py-1">
					<dt className="text-muted-foreground shrink-0">{t("users:dialog.details-created")}</dt>
					<dd>{formatDate(user.user_created)}</dd>
				</div>
				<div className="flex min-h-11 items-center justify-between gap-4 px-4 py-1">
					<dt className="text-muted-foreground shrink-0">{t("users:columns.last-login")}</dt>
					<dd>{user.user_last_login ? formatDate(user.user_last_login, undefined, { hour: true, minute: true }) : "—"}</dd>
				</div>
			</dl>

			{user.user_status === "pending" && auth.hasPermission("users:create") && (
				<div className="border-warning/30 bg-warning/5 flex items-center justify-between gap-4 rounded-xl border px-4 py-3">
					<div className="min-w-0">
						<p className="text-sm font-medium">{t("users:dialog.approve-title")}</p>
						<p className="text-muted-foreground text-sm">{t("users:dialog.approve-description")}</p>
					</div>

					<Button className="shrink-0" onClick={() => approve.mutate()} loading={approve.isPending} disabled={approve.isPending}>
						{t("users:dialog.approve")}
					</Button>
				</div>
			)}

			{canBlock && (
				<div className={cn("flex items-center justify-between gap-4 rounded-xl border px-4 py-3", blocked ? "border-danger/30 bg-danger/5" : "bg-background-surface")}>
					<div className="min-w-0">
						<p className="text-sm font-medium">{t(blocked ? "users:dialog.unblock-title" : "users:dialog.block-title")}</p>
						<p className="text-muted-foreground text-sm">{t(blocked ? "users:dialog.unblock-description" : "users:dialog.block-description")}</p>
					</div>

					{blocked ? (
						<Button className="shrink-0" variant="outline" onClick={() => setBlocked.mutate()} loading={setBlocked.isPending} disabled={setBlocked.isPending}>
							{t("users:dialog.unblock")}
						</Button>
					) : (
						<Button
							className="shrink-0"
							variant="danger-outline"
							icon={Ban}
							onClick={() => setConfirmOpen(true)}
							loading={setBlocked.isPending}
							disabled={setBlocked.isPending}
						>
							{t("users:dialog.block")}
						</Button>
					)}
				</div>
			)}

			<AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("users:dialog.block-confirm-title")}</AlertDialogTitle>
						<AlertDialogDescription>{t("users:dialog.block-confirm-description")}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel onClick={() => setConfirmOpen(false)}>{t("common:cancel")}</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							onClick={() => {
								setConfirmOpen(false);
								setBlocked.mutate();
							}}
						>
							{t("users:dialog.block")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
};
