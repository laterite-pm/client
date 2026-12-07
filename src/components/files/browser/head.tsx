// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Fragment, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import SearchBar from "@/components/ui/searchbar";
import { CreateDirectoryButton } from "./create-directory";
import { useDebounce, cn } from "@/lib/common/utils";
import { UploadFileButton } from "./upload-file";
import { FileAssociationType } from "@/lib/common/server/association-types";
import { useAuth } from "@auth";
import { fetch } from "@fetch";
import { Directory } from "@/lib/common/server/entity-types";
import { FolderGit } from "lucide-react";

interface FileBrowserHeadProps {
	parentId: string | null;
	associatedId: string;
	associationType: FileAssociationType;
	onSearchChange: (term: string) => void;
	loading: boolean;
}

export const FileBrowserHead: React.FC<FileBrowserHeadProps> = ({ parentId, onSearchChange, associatedId, associationType, loading }) => {
	const [search, setSearch] = useState("");
	const [stuck, setStuck] = useState(false);
	const sentinelRef = useRef<HTMLDivElement>(null);
	const debouncedSearch = useDebounce(search, 300);

	useEffect(() => {
		const sentinel = sentinelRef.current;
		if (!sentinel) return;

		const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), { threshold: 1 });
		observer.observe(sentinel);

		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		onSearchChange(debouncedSearch);
	}, [debouncedSearch]);

	return (
		<>
			<div ref={sentinelRef} aria-hidden className="h-px" />
			<div
				className={cn("bg-background/60 sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 backdrop-blur-lg transition-all md:px-10", stuck && "border-b")}
			>
				<FolderBreadcrumbs parentId={parentId} />

				<div className="flex items-center gap-3">
					<UploadFileButton associatedId={associatedId} associationType={associationType} parentId={parentId} />
					<CreateDirectoryButton associatedId={associatedId} parentId={parentId} />
					<SearchBar containerClassName="max-w-xs" placeholder="Search files..." onSearch={setSearch} loading={loading && !!debouncedSearch} />
				</div>
			</div>
		</>
	);
};

interface FolderBreadcrumbsProps {
	parentId: string | null;
}

const FolderBreadcrumbs: React.FC<FolderBreadcrumbsProps> = ({ parentId }) => {
	const auth = useAuth();

	const { data: path } = useQuery({
		queryKey: ["browser-directory-path", parentId],
		queryFn: () =>
			parentId
				? fetch<Pick<Directory, "directory_id" | "directory_name">>(
						{
							method: "GET",
							url: `/files/directories/${parentId}/path`
						},
						auth
					)
				: null
	});

	const crumbClass = "hover:bg-background-surface inline-flex items-center rounded px-1.5 py-0.5 leading-none transition-colors";

	return (
		<nav>
			<ul className="text-foreground-muted flex items-center gap-1 text-xs">
				{path && (
					<li>
						<Link from="/app/projects/$project_id/$page_id" to="." search={(prev) => ({ ...prev, directory_id: undefined })} className={crumbClass}>
							<FolderGit className="size-3" />
						</Link>
					</li>
				)}

				{path?.map((dir, i) => {
					const isLast = i === path.length - 1;
					return (
						<Fragment key={dir.directory_id}>
							<li aria-hidden>/</li>
							<li>
								{isLast ? (
									<span className={cn(crumbClass, "text-foreground font-medium")}>{dir.directory_name}</span>
								) : (
									<Link
										from="/app/projects/$project_id/$page_id"
										to="."
										search={(prev) => ({ ...prev, directory_id: dir.directory_id })}
										className={crumbClass}
									>
										{dir.directory_name}
									</Link>
								)}
							</li>
						</Fragment>
					);
				})}
			</ul>
		</nav>
	);
};
