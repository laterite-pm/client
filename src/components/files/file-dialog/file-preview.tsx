// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";

import { Loader } from "@/components/ui/loader";
import { getFileIcon } from "@/lib/common/files";
import { getLargestImageUrl } from "@/lib/common/image";
import { type File } from "@/lib/common/server/entity-types";
import { ZoomableImage } from "./zoomable-image";

const MAX_TEXT_PREVIEW_BYTES = 1024 * 1024;

export function FilePreview({ file }: { file: File }) {
	const auth = useAuth();

	if (file.media_type === "image" && getLargestImageUrl(file.urls)) {
		return <ZoomableImage key={file.file_id} file={file} />;
	}

	const FileIcon = getFileIcon(file);
	const noPreview = (
		<div className="flex size-full flex-col items-center justify-center gap-3 p-6 text-center">
			<div className="bg-primary/30 rounded-xl p-4">
				<FileIcon className="text-primary size-8" />
			</div>
			<p className="text-foreground-muted text-sm">No preview available for this file.</p>
		</div>
	);

	if (!file.urls?.download) return noPreview;

	const src = auth.activeSession.host + file.urls.download;
	const mime = file.upload_mime_type ?? "";

	if (mime === "application/pdf") {
		return (
			<object key={file.file_id} data={src} type="application/pdf" className="size-full">
				{noPreview}
			</object>
		);
	}

	if (mime.startsWith("video/")) {
		return (
			<div className="flex size-full items-center justify-center p-4">
				<video key={file.file_id} src={src} controls className="max-h-full max-w-full rounded-md shadow-lg" />
			</div>
		);
	}

	if (mime.startsWith("audio/")) {
		return (
			<div className="flex size-full flex-col items-center justify-center gap-6 p-6">
				<div className="bg-primary/30 rounded-xl p-4">
					<FileIcon className="text-primary size-8" />
				</div>
				<audio key={file.file_id} src={src} controls className="w-full max-w-md" />
			</div>
		);
	}

	if ((mime.startsWith("text/") || mime === "application/json") && file.upload_size !== null && file.upload_size <= MAX_TEXT_PREVIEW_BYTES) {
		return <TextPreview key={file.file_id} src={src} fileId={file.file_id} />;
	}

	return noPreview;
}

function TextPreview({ src, fileId }: { src: string; fileId: string }) {
	const { data: text, isLoading } = useQuery({
		queryKey: ["file-text", fileId],
		queryFn: () => fetch(src).then((response) => response.text())
	});

	if (isLoading) {
		return (
			<div className="flex size-full items-center justify-center">
				<Loader />
			</div>
		);
	}

	return (
		<div className="size-full overflow-auto p-4">
			<pre className="bg-background ring-foreground/10 min-h-full rounded-md p-4 font-mono text-xs leading-relaxed wrap-anywhere whitespace-pre-wrap shadow-lg ring-1">
				{text}
			</pre>
		</div>
	);
}
