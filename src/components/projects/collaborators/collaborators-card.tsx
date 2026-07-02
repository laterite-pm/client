// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Fragment, ReactElement, useEffect, useRef, useState } from "react";
import { ColumnDef, flexRender, RowData, SortingState, useTable } from "@tanstack/react-table";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { Search } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { sortableTableFeatures, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useShortcut } from "@/context/shortcuts";
import { cn } from "@/lib/common/utils";
import SearchBar from "@/components/ui/searchbar";
import { useTranslation } from "react-i18next";
import { CollaboratorsPagination } from "./collaborators-pagination";

const PAGE_SIZE = 10;

export function useCollaboratorsTableState() {
	const [sorting, setSorting] = useState<SortingState>([]);
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebouncedValue(search, { wait: 300 });
	const [pageIndex, setPageIndex] = useState(0);

	useEffect(() => {
		setPageIndex(0);
	}, [debouncedSearch, sorting]);

	const sort = sorting[0];

	return {
		sorting,
		setSorting,
		setSearch,
		pageIndex,
		setPageIndex,
		pageSize: PAGE_SIZE,
		queryKey: [debouncedSearch, pageIndex, sorting] as const,
		params: {
			search: debouncedSearch,
			limit: PAGE_SIZE,
			offset: pageIndex * PAGE_SIZE,
			...(sort && { order_by: sort.id, order: sort.desc ? "desc" : "asc" })
		}
	};
}

export type CollaboratorsTableState = ReturnType<typeof useCollaboratorsTableState>;

interface CollaboratorsCardProps<T extends RowData> {
	title: string;
	description: string;
	columns: ColumnDef<typeof sortableTableFeatures, T>[];
	data: T[];
	total: number;
	isFetching: boolean;
	state: CollaboratorsTableState;
	/** Only one card on the page should claim the local-search shortcut. */
	focusSearchShortcut?: boolean;
	action?: React.ReactNode;
	renderRow?: (item: T, row: ReactElement) => ReactElement;
}

export function CollaboratorsCard<T extends RowData>({
	title,
	description,
	columns,
	data,
	total,
	isFetching,
	state,
	focusSearchShortcut = false,
	action,
	renderRow
}: CollaboratorsCardProps<T>) {
	const { t } = useTranslation();
	const searchBarRef = useRef<HTMLInputElement>(null);

	useShortcut("local-search", () => {
		if (focusSearchShortcut) searchBarRef.current?.focus();
	});

	const table = useTable({
		features: sortableTableFeatures,
		data,
		columns,
		state: { sorting: state.sorting },
		onSortingChange: state.setSorting,
		manualSorting: true
	});

	return (
		<Card className="w-full">
			<CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
				<div className="flex flex-col space-y-1.5">
					<CardTitle>{title}</CardTitle>
					<CardDescription>{description}</CardDescription>
				</div>
				{action}
			</CardHeader>

			<CardContent className="space-y-4">
				<div className="relative w-full max-w-xs">
					<Search className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
					<SearchBar containerClassName="hidden lg:flex" ref={searchBarRef} onSearch={state.setSearch} loading={isFetching} />
				</div>

				<Table>
					<TableHeader>
						{table.getHeaderGroups().map((headerGroup) => (
							<TableRow key={headerGroup.id}>
								{headerGroup.headers.map((header) => (
									<TableHead key={header.id}>{header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}</TableHead>
								))}
							</TableRow>
						))}
					</TableHeader>

					<TableBody>
						{table.getRowModel().rows.length ? (
							table.getRowModel().rows.map((row) => {
								const tableRow = (
									<TableRow className={cn(renderRow && "hover:bg-background-elevated cursor-pointer")}>
										{row.getAllCells().map((cell) => (
											<TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
										))}
									</TableRow>
								);
								return <Fragment key={row.id}>{renderRow ? renderRow(row.original, tableRow) : tableRow}</Fragment>;
							})
						) : (
							<TableRow>
								<TableCell colSpan={columns.length} className="text-foreground-muted h-24 text-center">
									{isFetching ? t("projects:collaborators.loading") : t("projects:collaborators.not-found")}
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>

				<CollaboratorsPagination total={total} pageSize={state.pageSize} pageIndex={state.pageIndex} setPageIndex={state.setPageIndex} isFetching={isFetching} />
			</CardContent>
		</Card>
	);
}
