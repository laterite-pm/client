// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Loader } from "@/components/ui/loader";
import { useGlobalDialog } from "@/context/dialog";
import { type File, type User } from "@/lib/common/server/entity-types";
import { FileDetails } from "./file-details";
import { FilePreview } from "./file-preview";

export function FileDialog() {
	const auth = useAuth();
	const { fileDialog, closeFileDialog } = useGlobalDialog();

	const { data: file, isLoading } = useQuery({
		queryKey: ["file", fileDialog.fileId],
		queryFn: () => fetchSingle<File, [Partial<User>]>({ method: "GET", url: `/files/${fileDialog.fileId}` }, auth),
		enabled: fileDialog.open && typeof fileDialog.fileId === "string"
	});

	return (
		<Dialog
			open={fileDialog.open}
			onOpenChange={(open) => {
				if (!open) closeFileDialog();
			}}
		>
			<DialogContent className="h-[min(52rem,calc(100dvh-2rem))] grid-rows-[minmax(0,1fr)] overflow-hidden p-0 sm:max-w-6xl" showCloseButton={true}>
				<DialogTitle className="sr-only">File viewer</DialogTitle>
				<DialogDescription className="sr-only">{file ? `Viewing ${file.file_name}` : "No file selected"}</DialogDescription>

				{isLoading && (
					<div className="flex items-center justify-center p-6">
						<Loader />
					</div>
				)}

				{!isLoading && !file && <div className="text-foreground-muted flex items-center justify-center p-6 text-sm">This file could not be loaded.</div>}

				{!isLoading && file && (
					<div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[minmax(0,1fr)]">
						<div className="bg-background min-h-0 overflow-hidden bg-[radial-gradient(var(--color-background-surface)_1.5px,transparent_0)] bg-size-[10px_10px]">
							<FilePreview file={file} />
						</div>
						<FileDetails file={file} />
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
