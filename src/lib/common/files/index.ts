// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { CheckSquare, File as FileIcon, FileArchive, FileAudio, FileSpreadsheet, FileText, FileVideo, Image, type LucideIcon } from "lucide-react";
import { File } from "@/lib/common/server/entity-types";

/** Format a byte count into a human-readable string (e.g. "1.2 MB"). */
export const formatBytes = (bytes: number | null): string => {
	if (bytes === null || bytes <= 0) return "—";
	const units = ["B", "KB", "MB", "GB", "TB"];
	const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
	const value = bytes / Math.pow(1024, exp);
	return `${value.toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
};

/** Pick an icon based on the file type and, for uploads, the mime type. */
export const getFileIcon = (file: File): LucideIcon => {
	if (file.file_type === "checklist") return CheckSquare;

	const mime = file.upload_mime_type ?? file.media_type ?? "";
	if (mime.startsWith("image/")) return Image;
	if (mime.startsWith("video/")) return FileVideo;
	if (mime.startsWith("audio/")) return FileAudio;
	if (mime === "application/pdf" || mime.startsWith("text/")) return FileText;
	if (mime.includes("spreadsheet") || mime.includes("excel") || mime === "text/csv") return FileSpreadsheet;
	if (mime.includes("zip") || mime.includes("tar") || mime.includes("compressed") || mime.includes("rar")) return FileArchive;
	return FileIcon;
};
