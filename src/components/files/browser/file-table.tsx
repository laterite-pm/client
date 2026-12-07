// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { format } from "date-fns";
import { useEffect, useRef } from "react";
import { useDraggable } from "@dnd-kit/react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatBytes, getFileIcon } from "@/lib/common/files";
import { File } from "@/lib/common/server/entity-types";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { getSmallestImageUrl } from "@/lib/common/image";
import { useAuth } from "@auth";
import { cn } from "@/lib/common/utils";

interface FileTableProps {
	files: File[];
	onOpen: (file: File) => void;
}

export const FileTable: React.FC<FileTableProps> = ({ files, onOpen }) => {
	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Name</TableHead>
					<TableHead>Type</TableHead>
					<TableHead>Size</TableHead>
					<TableHead>Created</TableHead>
				</TableRow>
			</TableHeader>

			<TableBody>
				{files.map((file) => (
					<FileTableRow key={file.file_id} file={file} onOpen={onOpen} />
				))}
			</TableBody>
		</Table>
	);
};

interface FileTableRowProps {
	file: File;
	onOpen: (file: File) => void;
}

const FileTableRow: React.FC<FileTableRowProps> = ({ file, onOpen }) => {
	const { activeSession } = useAuth();
	const wasDragged = useRef(false);
	const { ref, isDragging } = useDraggable({
		id: file.file_id,
		type: "file"
	});

	useEffect(() => {
		if (isDragging) {
			wasDragged.current = true;
		}
	}, [isDragging]);

	const handleClick = () => {
		if (wasDragged.current) {
			wasDragged.current = false;
			return;
		}
		onOpen(file);
	};

	const Icon = getFileIcon(file);

	return (
		<tr
			ref={ref}
			data-slot="table-row"
			onClick={handleClick}
			onDoubleClick={handleClick}
			className={cn(
				"hover:bg-background-surface has-aria-expanded:bg-background-surface data-[state=selected]:bg-background-elevated cursor-pointer border-b transition-colors",
				isDragging && "opacity-50"
			)}
		>
			<TableCell>
				<div className="flex items-center gap-2.5">
					<Avatar>
						{file.urls ? (
							<AvatarImage src={activeSession.host + getSmallestImageUrl(file.urls)} blurhash={file.media_blurhash ?? undefined} />
						) : (
							<AvatarFallback>
								<Icon size={18} strokeWidth={1.5} className="text-foreground-muted shrink-0" />
							</AvatarFallback>
						)}
					</Avatar>
					<span className="truncate font-medium">
						{file.file_name ? file.file_name : file.file_type === "note" ? <span className="text-foreground-muted">Untitled note</span> : null}
					</span>
				</div>
			</TableCell>

			<TableCell className="text-foreground-muted">{file.file_type === "note" ? "Note" : (file.upload_mime_type ?? file.media_type)}</TableCell>
			<TableCell className="text-foreground-muted">{file.file_type === "checklist" ? "—" : formatBytes(file.upload_size ?? file.media_size ?? file.note_size)}</TableCell>
			<TableCell className="text-foreground-muted">{format(new Date(file.file_created), "dd MMM yyyy")}</TableCell>
		</tr>
	);
};
