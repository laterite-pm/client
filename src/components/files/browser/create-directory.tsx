// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { sendServerRequest } from "@fetch";
import { useAuth } from "@auth";
import { LateriteServerResponse } from "@/lib/common/server/fetch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

interface CreateDirectoryButtonProps {
	associatedId: string;
	/** The directory the new folder is created in, or `null` at the root. */
	parentId: string | null;
}

export const CreateDirectoryButton: React.FC<CreateDirectoryButtonProps> = ({ associatedId, parentId }) => {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { t } = useTranslation("files");
	const [open, setOpen] = useState(false);
	const [name, setName] = useState("");

	const newDirectory = useMutation({
		mutationFn: async (directoryName: string) => {
			const body = {
				directory_name: directoryName,
				directory_associated_id: associatedId,
				directory_parent_id: parentId
			};

			const r = await sendServerRequest<{ directory_id: string }, [], typeof body>(
				{
					method: "POST",
					url: "/files/directories",
					body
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
			queryClient.invalidateQueries({ queryKey: ["browser-directories", associatedId] });
			setName("");
			setOpen(false);
		},
		onError: (err: LateriteServerResponse) => {
			toast.error(err.message ?? "Failed to create folder");
		}
	});

	const submit = () => {
		const trimmed = name.trim();
		if (!trimmed) return;
		newDirectory.mutate(trimmed);
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Button variant="outline">
						<FolderPlus />
						{t("new-folder")}
					</Button>
				}
			/>

			<PopoverContent align="start" className="w-64">
				<Input
					autoFocus
					value={name}
					placeholder={t("folder-name")}
					onChange={(e) => setName(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter") {
							e.preventDefault();
							submit();
						}
					}}
				/>

				<Button onClick={submit} loading={newDirectory.isPending} disabled={newDirectory.isPending || name.trim().length === 0}>
					{t("create")}
				</Button>
			</PopoverContent>
		</Popover>
	);
};
