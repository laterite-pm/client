// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { CustomFieldOption } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { LateriteServerResponse } from "@/lib/common/server/fetch";

export const DeleteCustomFieldOptionDialog: React.FC<{ projectId: string; fieldId: string; option: CustomFieldOption }> = ({ projectId, fieldId, option }) => {
	const { t } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const [open, setOpen] = useState(false);

	const remove = useMutation({
		mutationFn: async () => {
			const r = await sendServerRequest(
				{
					method: "DELETE",
					url: `/projects/${projectId}/fields/${fieldId}/options/${option.option_id}`
				},
				auth
			);

			return r.match(
				(d) => d,
				(err) => {
					throw err;
				}
			);
		},
		onSuccess: () => {
			toast.success(t("projects:fields.custom.options.delete.deleted-toast"));
			queryClient.invalidateQueries({ queryKey: ["project-custom-fields", projectId] });
			setOpen(false);
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? t("projects:fields.custom.error-toast"));
		}
	});

	return (
		<AlertDialog open={open} onOpenChange={setOpen}>
			<AlertDialogTrigger render={<Button className="text-danger" variant="ghost-muted" size="icon-xs" icon={Trash2} />} />

			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{t("projects:fields.custom.options.delete.title")}</AlertDialogTitle>
					<AlertDialogDescription>{t("projects:fields.custom.options.delete.description", { name: option.option_name })}</AlertDialogDescription>
				</AlertDialogHeader>

				<AlertDialogFooter>
					<AlertDialogCancel>{t("projects:fields.custom.cancel")}</AlertDialogCancel>
					<AlertDialogAction variant="destructive" onClick={() => remove.mutate()} disabled={remove.isPending} loading={remove.isPending}>
						{t("projects:fields.custom.options.delete.confirm")}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
};
