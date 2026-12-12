// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { enUS, nl } from "date-fns/locale";
import { Download, FolderOpen, Plus, SearchX, StickyNote, TriangleAlert, Upload } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { useGlobalDialog } from "@/context/dialog";
import { useShortcut } from "@/context/shortcuts";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import SearchBar from "@/components/ui/searchbar";
import { Notepad } from "@/components/notepad";
import { formatBytes, getFileIcon } from "@/lib/common/files";
import { getSmallestImageUrl } from "@/lib/common/image";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { File } from "@/lib/common/server/entity-types";
import { Loader } from "@/components/ui/loader";
import { useTaskSheet } from "./context";

const FILE_PAGE_SIZE = 20;

export const TaskSheetFiles: React.FC = () => {
	const { i18n } = useTranslation();
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { openFileDialog } = useGlobalDialog();
	const { taskId, permissions } = useTaskSheet();
	const canCreate = permissions.createFiles;
	const locale = i18n.language.startsWith("nl") ? nl : enUS;

	const [search, setSearch] = useState("");
	const [noteDialogOpen, setNoteDialogOpen] = useState(false);
	const [openNoteId, setOpenNoteId] = useState<string>();
	const searchBarRef = useRef<HTMLInputElement>(null);
	const uploadInputRef = useRef<HTMLInputElement>(null);
	const [uploading, setUploading] = useState(false);

	useShortcut("local-search", () => {
		searchBarRef.current?.focus();
	});

	const onUploadSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
		const files = event.target.files;
		if (!files || files.length === 0 || !taskId) return;

		setUploading(true);

		const formData = new FormData();
		formData.set("meta", JSON.stringify({ associated_id: taskId, association_type: "task" }));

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
				queryClient.invalidateQueries({ queryKey: ["task-files", taskId] });
			},
			(err) => {
				toast.error(err.message);
				console.error(err);
			}
		);

		setUploading(false);
		if (uploadInputRef.current) uploadInputRef.current.value = "";
	};

	const {
		data: filePages,
		isLoading,
		isError,
		isFetching,
		isFetchingNextPage,
		hasNextPage,
		fetchNextPage
	} = useInfiniteQuery({
		queryKey: ["task-files", taskId, search],
		queryFn: ({ pageParam }: { pageParam: number }) =>
			fetch<File>(
				{
					method: "GET",
					url: "/files",
					params: {
						associated_id: taskId,
						order_by: "file_created",
						order: "desc",
						limit: FILE_PAGE_SIZE,
						offset: pageParam,
						...(search ? { search } : {})
					}
				},
				auth
			),
		initialPageParam: 0,
		getNextPageParam: (lastPage: File[] | null, _allPages, lastPageParam: number) => {
			if (!lastPage || lastPage.length < FILE_PAGE_SIZE) return undefined;
			return lastPageParam + FILE_PAGE_SIZE;
		},
		enabled: !!taskId
	});

	const files = filePages?.pages.flatMap((page) => page ?? []) ?? [];
	const loadMoreFilesRef = useIntersectionObserver({
		onIntersect: hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined
	});

	// Without files the empty state offers the add menu, so the search bar and its add button are not needed.
	const showHeader = files.length > 0 || !!search;

	return (
		<div className="flex flex-col gap-2">
			{canCreate && <input ref={uploadInputRef} type="file" multiple className="hidden" onChange={onUploadSelected} />}

			{showHeader && (
				<div className="flex items-center justify-between gap-2">
					<SearchBar
						ref={searchBarRef}
						containerClassName="max-w-60"
						placeholder="Search files..."
						onSearch={setSearch}
						loading={isFetching && !isFetchingNextPage && !!search}
					/>

					{canCreate && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost-muted" size="icon-sm" disabled={uploading} loading={uploading} aria-label="Add to task">
									<Plus />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="min-w-40">
								<DropdownMenuItem onClick={() => uploadInputRef.current?.click()}>
									<Upload />
									Upload file
								</DropdownMenuItem>
								<DropdownMenuItem onClick={() => setNoteDialogOpen(true)}>
									<StickyNote />
									Note
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					)}
				</div>
			)}

			{taskId && (
				<Dialog
					open={noteDialogOpen}
					onOpenChange={(open) => {
						setNoteDialogOpen(open);
						if (!open) queryClient.invalidateQueries({ queryKey: ["task-files", taskId] });
					}}
				>
					<DialogContent className="h-[85vh] grid-rows-1 overflow-hidden p-0 sm:max-w-5xl">
						<Notepad associatedId={taskId} associationType="task" initialNewNote hideSidebar />
					</DialogContent>
				</Dialog>
			)}

			{taskId && (
				<Dialog
					open={!!openNoteId}
					onOpenChange={(open) => {
						if (open) return;
						setOpenNoteId(undefined);
						queryClient.invalidateQueries({ queryKey: ["task-files", taskId] });
					}}
				>
					<DialogContent className="h-[85vh] grid-rows-1 overflow-hidden p-0 sm:max-w-5xl">
						<Notepad associatedId={taskId} associationType="task" initialNoteId={openNoteId} hideSidebar />
					</DialogContent>
				</Dialog>
			)}

			{isLoading ? (
				<Empty className="bg-background-surface/30 border">
					<EmptyMedia variant="icon">
						<Spinner />
					</EmptyMedia>
					<EmptyHeader>
						<EmptyTitle>Loading files</EmptyTitle>
					</EmptyHeader>
				</Empty>
			) : isError ? (
				<Empty className="bg-background-surface/30 border">
					<EmptyMedia variant="icon" className="bg-danger/10 text-danger">
						<TriangleAlert />
					</EmptyMedia>
					<EmptyHeader>
						<EmptyTitle>Failed to load files</EmptyTitle>
						<EmptyDescription>Refresh the page or try again in a moment.</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : files.length === 0 && search ? (
				<Empty className="bg-background-surface/30 border">
					<EmptyMedia variant="icon">
						<SearchX />
					</EmptyMedia>
					<EmptyHeader>
						<EmptyTitle>No matching files</EmptyTitle>
						<EmptyDescription>Try a different search term or clear the search.</EmptyDescription>
					</EmptyHeader>
				</Empty>
			) : files.length === 0 ? (
				<Empty className="bg-background-surface/30 border">
					<EmptyMedia variant="icon">
						<FolderOpen />
					</EmptyMedia>
					<EmptyHeader>
						<EmptyTitle>No files yet</EmptyTitle>
						<EmptyDescription>Files uploaded to this task will show up here.</EmptyDescription>
					</EmptyHeader>
					{canCreate && (
						<EmptyContent>
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button variant="outline" disabled={uploading} loading={uploading}>
										<Plus />
										Add file
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent align="center" className="min-w-40">
									<DropdownMenuItem onClick={() => uploadInputRef.current?.click()}>
										<Upload />
										Upload file
									</DropdownMenuItem>
									<DropdownMenuItem onClick={() => setNoteDialogOpen(true)}>
										<StickyNote />
										Note
									</DropdownMenuItem>
								</DropdownMenuContent>
							</DropdownMenu>
						</EmptyContent>
					)}
				</Empty>
			) : (
				<>
					{files.map((file) => {
						const FileIcon = getFileIcon(file);
						const isImage = file.media_type === "image" || file.upload_mime_type?.startsWith("image/");

						return (
							<div
								key={file.file_id}
								onClick={() => {
									if (file.file_type === "note") {
										setOpenNoteId(file.file_id);
									} else if (file.file_type !== "checklist") {
										openFileDialog(file.file_id);
									}
								}}
								className="bg-background-surface/50 hover:border-border group flex cursor-pointer items-center gap-3 rounded-md border border-transparent p-2 transition-colors"
							>
								{isImage ? (
									<Avatar className="size-9 rounded-lg">
										<AvatarImage src={auth.activeSession.host + getSmallestImageUrl(file.urls)} blurhash={file.media_blurhash ?? undefined} />
										<AvatarFallback className="bg-primary/30 rounded-lg">
											<FileIcon className="text-primary size-5" />
										</AvatarFallback>
									</Avatar>
								) : (
									<div className="bg-primary/30 shrink-0 rounded-lg p-2">
										<FileIcon className="text-primary size-5" />
									</div>
								)}

								<div className="flex min-w-0 flex-1 flex-col">
									<span className="truncate text-sm font-medium">{file.file_name}</span>
									<span className="text-foreground-muted truncate text-xs">
										{formatBytes(file.upload_size ?? file.media_size ?? file.note_size)} · {file.first_name} {file.last_name} ·{" "}
										{formatDistanceToNow(new Date(file.file_created), { addSuffix: true, locale })}
									</span>
								</div>

								{file.urls?.download && (
									<a
										href={auth.activeSession.host + file.urls.download}
										onClick={(e) => e.stopPropagation()}
										aria-label={`Download ${file.file_name}`}
										className="text-foreground-muted hover:text-foreground shrink-0 rounded-md p-1.5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 max-md:opacity-100"
									>
										<Download className="size-4" />
									</a>
								)}
							</div>
						);
					})}

					{hasNextPage && (
						<div ref={loadMoreFilesRef} className="flex h-14 items-center justify-center">
							<Loader />
						</div>
					)}
				</>
			)}
		</div>
	);
};
