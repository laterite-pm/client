// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { type InfiniteData, useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { FolderOpen, SearchX, TriangleAlert } from "lucide-react";
import { DragDropProvider, type DragDropEventHandlers } from "@dnd-kit/react";
import { toast } from "sonner";
import { sendServerRequest } from "@fetch";
import { useAuth } from "@auth";
import { useGlobalDialog } from "@/context/dialog";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Notepad } from "@/components/notepad";
import { Directory, File } from "@/lib/common/server/entity-types";
import { FileBrowserDirectories } from "./directories";
import { FileTable } from "./file-table";
import { useState } from "react";
import { FileBrowserHead } from "./head";
import { FileAssociationType } from "@/lib/common/server/association-types";
import { fetch } from "@fetch";
import { UploadFileButton } from "./upload-file";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { Loader } from "@/components/ui/loader";

interface FileBrowserProps {
	associatedId: string;
	associationType: FileAssociationType;
}

const FILE_PAGE_SIZE = 50;

export const FileBrowser: React.FC<FileBrowserProps> = ({ associatedId, associationType }) => {
	const auth = useAuth();
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const { directory_id } = useSearch({ from: "/app/projects/$project_id/$page_id" });
	const parentId = directory_id ?? null;
	const [search, setSearch] = useState<string>();
	const { openFileDialog } = useGlobalDialog();
	const [openNoteId, setOpenNoteId] = useState<string>();

	const filesQueryKey = ["browser-files", associatedId, parentId, search];

	const { data: directories } = useQuery({
		queryKey: ["browser-directories", associatedId, parentId, search],
		queryFn: () =>
			fetch<Directory>(
				{
					method: "GET",
					url: "/files/directories",
					params: {
						associated_id: associatedId,
						...(parentId ? { parent_id: parentId } : {}),
						order_by: "directory_name",
						order: "asc",
						...(search ? { search } : {})
					}
				},
				auth
			)
	});

	const {
		data: filePages,
		isLoading,
		isError,
		isFetchingNextPage,
		hasNextPage,
		fetchNextPage
	} = useInfiniteQuery({
		queryKey: filesQueryKey,
		queryFn: ({ pageParam }: { pageParam: number }) =>
			fetch<File>(
				{
					method: "GET",
					url: "/files",
					params: {
						associated_id: associatedId,
						...(parentId ? { parent_id: parentId } : {}),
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
		}
	});
	const files = filePages?.pages.flatMap((page) => page ?? []) ?? [];
	const loadMoreFilesRef = useIntersectionObserver({
		onIntersect: hasNextPage && !isFetchingNextPage ? () => void fetchNextPage() : undefined
	});

	const openDirectory = (directory: Directory) => {
		navigate({
			from: "/app/projects/$project_id/$page_id",
			to: ".",
			search: (prev) => ({ ...prev, directory_id: directory.directory_id })
		});
	};

	const openFile = (file: File) => {
		if (file.file_type === "note") {
			setOpenNoteId(file.file_id);
		} else if (file.file_type !== "checklist") {
			openFileDialog(file.file_id);
		}
	};

	const onDragEnd: NonNullable<DragDropEventHandlers["onDragEnd"]> = async (event) => {
		if (event.canceled) return;
		const { source, target } = event.operation;
		if (!source || !target || source.type !== "file" || target.type !== "directory") return;

		const fileId = source.id as string;
		const directoryId = target.id as string;

		const previous = queryClient.getQueryData<InfiniteData<File[] | null>>(filesQueryKey);
		const file = previous?.pages.flatMap((page) => page ?? []).find((file) => file.file_id === fileId);

		if (!file) return;

		queryClient.setQueryData<InfiniteData<File[] | null>>(filesQueryKey, (data) => {
			if (!data) return data;
			return {
				...data,
				pages: data.pages.map((page) => page?.filter((file) => file.file_id !== fileId) ?? null)
			};
		});

		const result = await sendServerRequest(
			{
				method: "PATCH",
				url: `/files/${fileId}/parent`,
				body: { association_id: file.file_association_id, parent_id: directoryId }
			},
			auth
		);

		console.log(result);

		result.match(
			() => {
				queryClient.invalidateQueries({ queryKey: ["browser-directories", associatedId, directoryId] });
			},
			(err) => {
				queryClient.setQueryData(filesQueryKey, previous);
				toast.error((err as Record<string, any>).message ?? err);
			}
		);
	};

	return (
		<div>
			<FileBrowserHead parentId={parentId} associatedId={associatedId} associationType={associationType} onSearchChange={setSearch} loading={isLoading} />

			<DragDropProvider onDragEnd={onDragEnd}>
				<div className="flex flex-col gap-6 px-5 pb-10 md:px-10">
					{directories && directories.length > 0 && <FileBrowserDirectories directories={directories} onOpen={openDirectory} />}

					{isLoading ? (
						<Empty className="bg-background-surface/30 m-auto min-h-64 max-w-100 border">
							<EmptyMedia variant="icon">
								<Spinner />
							</EmptyMedia>
							<EmptyHeader>
								<EmptyTitle>Loading files</EmptyTitle>
								<EmptyDescription>Checking this folder for files and directories.</EmptyDescription>
							</EmptyHeader>
						</Empty>
					) : isError ? (
						<Empty className="bg-background-surface/30 m-auto min-h-64 max-w-100 border">
							<EmptyMedia variant="icon" className="bg-danger/10 text-danger">
								<TriangleAlert />
							</EmptyMedia>
							<EmptyHeader>
								<EmptyTitle>Failed to load files</EmptyTitle>
								<EmptyDescription>Refresh the page or try again in a moment.</EmptyDescription>
							</EmptyHeader>
						</Empty>
					) : files.length === 0 ? (
						<Empty className="bg-background-surface/30 m-auto min-h-64 max-w-100 border">
							<EmptyMedia variant="icon">{search ? <SearchX /> : <FolderOpen />}</EmptyMedia>
							<EmptyHeader>
								<EmptyTitle>{search ? "No matching files" : "No files yet"}</EmptyTitle>
								<EmptyDescription>{search ? "Try a different search term or clear the search." : "Upload a file to get started."}</EmptyDescription>
							</EmptyHeader>

							<EmptyContent>
								<UploadFileButton associatedId={associatedId} associationType={associationType} parentId={parentId} />
							</EmptyContent>
						</Empty>
					) : (
						<>
							<FileTable files={files} onOpen={openFile} />

							{hasNextPage && (
								<div ref={loadMoreFilesRef} className="mt-10 flex h-14 items-center justify-center">
									<Loader />
								</div>
							)}
						</>
					)}
				</div>
			</DragDropProvider>

			<Dialog open={!!openNoteId} onOpenChange={(open) => !open && setOpenNoteId(undefined)}>
				<DialogContent className="h-[85vh] grid-rows-1 overflow-hidden p-0 sm:max-w-5xl">
					<Notepad associatedId={associatedId} associationType={associationType} initialNoteId={openNoteId} hideSidebar />
				</DialogContent>
			</Dialog>
		</div>
	);
};
