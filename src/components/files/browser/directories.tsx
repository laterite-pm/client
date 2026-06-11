// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Folder } from "lucide-react";
import { useDroppable } from "@dnd-kit/react";
import { cn } from "@/lib/common/utils";
import { Directory } from "@/lib/common/server/entity-types";

interface FileBrowserDirectoriesProps {
	directories: Directory[];
	onOpen: (directory: Directory) => void;
}

export const FileBrowserDirectories: React.FC<FileBrowserDirectoriesProps> = ({ directories, onOpen }) => {
	return (
		<div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-4">
			{directories.map((directory) => (
				<DirectoryTile key={directory.directory_id} directory={directory} onOpen={onOpen} />
			))}
		</div>
	);
};

interface DirectoryProps {
	directory: Directory;
	onOpen: (directory: Directory) => void;
}

const DirectoryTile: React.FC<DirectoryProps> = ({ directory, onOpen }) => {
	const { ref, isDropTarget } = useDroppable({
		id: directory.directory_id,
		type: "directory",
		accept: ["file"]
	});

	return (
		<button
			ref={ref}
			type="button"
			onClick={() => onOpen(directory)}
			onDoubleClick={() => onOpen(directory)}
			title={directory.directory_name}
			className={cn(
				"group bg-background-surface hover:border-primary border-border hover:bg-background-elevated focus-visible:border-border flex w-full cursor-pointer items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-all focus:outline-none",
				isDropTarget && "border-primary bg-primary/5"
			)}
		>
			<span className="bg-primary/10 text-primary group-hover:bg-primary/15 flex size-8 shrink-0 items-center justify-center rounded transition-colors">
				<Folder size={16} strokeWidth={2} />
			</span>
			<span className="truncate text-sm font-medium">{directory.directory_name}</span>
		</button>
	);
};
