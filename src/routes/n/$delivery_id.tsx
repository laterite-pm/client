// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { sendServerRequest } from "@fetch";
import { useGlobalDialog } from "@/context/dialog";
import { NotificationDelivery } from "@/components/notifications/notification-toast";
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/n/$delivery_id")({
	loader: async ({ params, context }) => {
		const result = await sendServerRequest<NotificationDelivery>(
			{
				url: `/notifications/delivery/${params.delivery_id}`,
				method: "GET"
			},
			context.auth
		);

		console.log(result);

		return result.match(
			async (response) => {
				const delivery = response.data?.[0];
				if (!delivery) throw new Error("notification-not-found");

				await sendServerRequest({ method: "PATCH", url: `/notifications/delivery/${delivery.delivery_id}/read` }, context.auth);

				return delivery;
			},
			(err) => {
				if (err.error === "notification-not-found" || err.status === 404) {
					throw new Error("notification-not-found");
				}

				throw new Error("Unable to open this notification");
			}
		);
	},
	component: RouteComponent,
	errorComponent: NotificationLinkErrorComponent
});

function RouteComponent() {
	const delivery = Route.useLoaderData();
	const { setTaskSheet } = useGlobalDialog();
	const navigate = useNavigate();

	useEffect(() => {
		if (delivery.notification_association_type === "project.invite" && delivery.notification_associated_id) {
			navigate({ to: "/invite/$invite_id", params: { invite_id: delivery.notification_associated_id }, replace: true });
			return;
		}

		const taskId = delivery.comment_associated_id ?? delivery.notification_associated_id;
		const projectId = delivery.task_association_associated_id ?? undefined;

		if (taskId) {
			setTaskSheet({ open: true, taskId, associatedId: projectId, associationType: projectId ? "project" : undefined });
		}

		if (projectId) {
			navigate({ to: "/app/projects/$project_id", params: { project_id: projectId }, replace: true });
			return;
		}

		navigate({ to: "/app/tasks", replace: true });
	}, [delivery, navigate, setTaskSheet]);

	return null;
}

function NotificationLinkErrorComponent({ error }: { error: unknown }) {
	const navigate = useNavigate();
	const { t } = useTranslation();
	const isNotFound = error instanceof Error && error.message === "notification-not-found";

	return (
		<AlertDialog open>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{isNotFound ? t("notifications:link.invalid-title") : t("notifications:link.error-title")}</AlertDialogTitle>
					<AlertDialogDescription>{isNotFound ? t("notifications:link.invalid-description") : t("notifications:link.error-description")}</AlertDialogDescription>
				</AlertDialogHeader>
				<AlertDialogAction onClick={() => navigate({ to: "/app" })}>{t("notifications:link.back-home")}</AlertDialogAction>
			</AlertDialogContent>
		</AlertDialog>
	);
}
