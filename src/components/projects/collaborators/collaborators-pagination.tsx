// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn } from "@/lib/common/utils";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import { useTranslation } from "react-i18next";

interface CollaboratorsPaginationProps {
	total: number;
	pageSize: number;
	pageIndex: number;
	setPageIndex: React.Dispatch<React.SetStateAction<number>>;
	isFetching: boolean;
}

export const CollaboratorsPagination: React.FC<CollaboratorsPaginationProps> = ({ total, pageSize, pageIndex, setPageIndex, isFetching }) => {
	const { t } = useTranslation();

	const pageCount = Math.ceil(total / pageSize);
	const rangeStart = total === 0 ? 0 : pageIndex * pageSize + 1;
	const rangeEnd = Math.min((pageIndex + 1) * pageSize, total);

	const isFirstPage = pageIndex === 0;
	const isLastPage = pageIndex >= pageCount - 1;

	const pageLinks: (number | "ellipsis")[] = [];
	if (pageCount <= 7) {
		for (let i = 0; i < pageCount; i++) pageLinks.push(i);
	} else {
		pageLinks.push(0);
		if (pageIndex > 2) pageLinks.push("ellipsis");

		const start = Math.max(1, pageIndex - 1);
		const end = Math.min(pageCount - 2, pageIndex + 1);
		for (let i = start; i <= end; i++) pageLinks.push(i);

		if (pageIndex < pageCount - 3) pageLinks.push("ellipsis");
		pageLinks.push(pageCount - 1);
	}

	return (
		<div className="flex items-center justify-between">
			<span className="text-foreground-muted text-sm">{t("projects:collaborators.pagination.showing", { rangeStart, rangeEnd, total })}</span>
			<Pagination className="mx-0 w-auto justify-end">
				<PaginationContent>
					<PaginationItem>
						<PaginationPrevious
							text=""
							onClick={(e) => {
								e.preventDefault();
								setPageIndex((p) => Math.max(0, p - 1));
							}}
							aria-disabled={isFirstPage || isFetching}
							className={cn((isFirstPage || isFetching) && "pointer-events-none opacity-50")}
						/>
					</PaginationItem>

					{pageLinks.map((page, i) =>
						page === "ellipsis" ? (
							<PaginationItem key={`ellipsis-${i}`}>
								<PaginationEllipsis />
							</PaginationItem>
						) : (
							<PaginationItem key={page}>
								<PaginationLink
									isActive={page === pageIndex}
									onClick={(e) => {
										e.preventDefault();
										setPageIndex(page);
									}}
									aria-disabled={isFetching}
								>
									{page + 1}
								</PaginationLink>
							</PaginationItem>
						)
					)}

					<PaginationItem>
						<PaginationNext
							text=""
							onClick={(e) => {
								e.preventDefault();
								setPageIndex((p) => p + 1);
							}}
							aria-disabled={isLastPage || isFetching}
							className={cn((isLastPage || isFetching) && "pointer-events-none opacity-50")}
						/>
					</PaginationItem>
				</PaginationContent>
			</Pagination>
		</div>
	);
};
