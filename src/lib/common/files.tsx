// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { CheckSquare, FileArchive, FileAudio, Image, FileIcon, FileSpreadsheet, FileText, FileVideo, LucideIcon, NotebookPen } from "lucide-react";
import { File } from "./server/entity-types";

export const formatBytes = (bytes: number | null): string => {
	if (bytes === null || bytes <= 0) return "—";
	const units = ["B", "KB", "MB", "GB", "TB"];
	const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
	const value = bytes / Math.pow(1024, exp);
	return `${value.toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
};

export const getFileIcon = (file: File): LucideIcon => {
	if (file.file_type === "checklist") return CheckSquare;
	if (file.file_type === "note") return NotebookPen;

	if (file.media_type === "image") return Image;
	if (file.media_type === "video") return FileVideo;

	const mime = file.upload_mime_type ?? "";

	if (mime.startsWith("image/")) return Image;
	if (mime.startsWith("video/")) return FileVideo;
	if (mime.startsWith("audio/")) return FileAudio;
	if (mime === "application/pdf" || mime.startsWith("text/")) return FileText;
	if (mime.includes("spreadsheet") || mime.includes("excel") || mime === "text/csv") return FileSpreadsheet;
	if (mime.includes("zip") || mime.includes("tar") || mime.includes("compressed") || mime.includes("rar")) return FileArchive;
	return FileIcon;
};
