// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { Column, RowData, rowSortingFeature, tableFeatures } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { cn } from "@/lib/common/utils";
import { Button } from "@/components/ui/button";

function Table({ className, ...props }: React.ComponentProps<"table">) {
	return (
		<div data-slot="table-container" className="border-border relative w-full overflow-x-auto rounded-md border">
			<table data-slot="table" className={cn("w-full caption-bottom text-sm", className)} {...props} />
		</div>
	);
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
	return <thead data-slot="table-header" className={cn("[&_tr]:border-b", className)} {...props} />;
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
	return <tbody data-slot="table-body" className={cn("[&_tr:last-child]:border-0", className)} {...props} />;
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
	return <tfoot data-slot="table-footer" className={cn("bg-background-surface border-t font-medium [&>tr]:last:border-b-0", className)} {...props} />;
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
	return (
		<tr
			data-slot="table-row"
			className={cn("hover:bg-background-surface has-aria-expanded:bg-background-surface data-[state=selected]:bg-background-elevated border-b transition-colors", className)}
			{...props}
		/>
	);
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
	return (
		<th
			data-slot="table-head"
			className={cn("text-foreground h-10 px-2 text-left align-middle font-medium whitespace-nowrap [&:has([role=checkbox])]:pr-0", className)}
			{...props}
		/>
	);
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
	return <td data-slot="table-cell" className={cn("p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0", className)} {...props} />;
}

function TableCaption({ className, ...props }: React.ComponentProps<"caption">) {
	return <caption data-slot="table-caption" className={cn("text-foreground-muted mt-4 text-sm", className)} {...props} />;
}

const sortableTableFeatures = tableFeatures({ rowSortingFeature });

function TableSortableHeader<TData extends RowData, TValue>({
	column,
	label,
	className
}: {
	column: Column<typeof sortableTableFeatures, TData, TValue>;
	label: string;
	className?: string;
}) {
	const sorted = column.getIsSorted();
	return (
		<Button variant="ghost" size="sm" className={cn("-ml-2 h-8", className)} onClick={() => column.toggleSorting(sorted === "asc")}>
			{label}
			{sorted === "asc" && <ArrowUp className="size-3.5" />}
			{sorted === "desc" && <ArrowDown className="size-3.5" />}
			{!sorted && <ChevronsUpDown className="size-3.5 opacity-50" />}
		</Button>
	);
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption, TableSortableHeader, sortableTableFeatures };
