// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendServerRequest } from "@fetch";
import { useAuth } from "@auth";
import { UploadIcon } from "lucide-react";
import { FileAssociationType } from "@/lib/common/server/association-types";
import { useQueryClient } from "@tanstack/react-query";

interface UploadFileButtonProps {
	associatedId: string;
	parentId?: string | null;
	associationType: FileAssociationType;
}

export const UploadFileButton: React.FC<UploadFileButtonProps> = ({ associatedId, associationType, parentId }) => {
	const auth = useAuth();
	const inputRef = useRef<HTMLInputElement>(null);
	const queryClient = useQueryClient();
	const [uploading, setUploading] = useState(false);

	const onFilesSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const files = event.target.files;
		if (!files || files.length === 0) return;

		setUploading(true);

		const formData = new FormData();
		formData.set(
			"meta",
			JSON.stringify({
				associated_id: associatedId,
				association_type: associationType,
				parent_id: parentId
			})
		);

		for (const file of files) {
			formData.append("files", file);
		}

		const result = await sendServerRequest(
			{
				method: "POST",
				url: "/files/upload",
				body: formData
			},
			auth
		);

		result.match(
			(_) => {
				toast.success("File uploaded");
				queryClient.invalidateQueries({ queryKey: ["browser-files", associatedId] });
			},
			(err) => {
				toast.error(err.message);
				console.error(err);
			}
		);

		setUploading(false);
		if (inputRef.current) inputRef.current.value = "";
	};
	return (
		<div>
			<input ref={inputRef} type="file" multiple className="hidden" onChange={onFilesSelected} />
			<Button disabled={uploading} loading={uploading} onClick={() => inputRef.current?.click()}>
				<UploadIcon />
				Upload file
			</Button>
		</div>
	);
};
