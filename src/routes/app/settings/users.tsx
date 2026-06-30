// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ColumnDef, flexRender, SortingState, useTable } from "@tanstack/react-table";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { UserDialog } from "@/components/settings/user-dialog";
import { InvitationActions } from "@/components/settings/invitation-actions";
import { InviteUserDialog } from "@/components/settings/invite-user-dialog";
import { UserAvatarRaw } from "@/components/ui/avatar";
import { Badge, BadgeVariant } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Pagination, PaginationContent, PaginationEllipsis, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from "@/components/ui/pagination";
import SearchBar from "@/components/ui/searchbar";
import { sortableTableFeatures, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSortableHeader } from "@/components/ui/table";
import { useShortcut } from "@/context/shortcuts";
import { formatDate } from "@/lib/common/dates";
import { User } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { cn } from "@/lib/common/utils";

export const Route = createFileRoute("/app/settings/users")({
	component: UsersPage,
	staticData: {
		crumb: "settings.users"
	}
});

const PAGE_SIZE = 10;

type UserRow = User & {
	email_invitation_id: string | null;
	email_invitation_email: string | null;
	email_invitation_expires: string | null;
};

const statusVariant: Record<string, BadgeVariant["variant"]> = {
	active: "success",
	invited: "info",
	inactive: "gray",
	pending: "warning",
	suspended: "danger",
	blocked: "danger"
};

function UsersPage() {
	const { t } = useTranslation();
	const auth = useAuth();
	const searchBarRef = useRef<HTMLInputElement>(null);
	const [sorting, setSorting] = useState<SortingState>([]);
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebouncedValue(search, { wait: 300 });
	const [pageIndex, setPageIndex] = useState(0);

	useShortcut("local-search", () => {
		searchBarRef.current?.focus();
	});

	useEffect(() => {
		setPageIndex(0);
	}, [debouncedSearch, sorting]);

	const { data: userPage, isFetching } = useQuery({
		queryKey: ["users", "table", debouncedSearch, pageIndex, sorting],
		queryFn: () => {
			const sort = sorting[0];
			return fetchSingle<RowWithMeta<UserRow>>(
				{
					method: "GET",
					url: "/users",
					params: {
						search: debouncedSearch,
						columns: ["first_name", "last_name", "user_id", "user_status", "user_last_login"],
						include_invited: true,
						limit: PAGE_SIZE,
						offset: pageIndex * PAGE_SIZE,
						...(sort && { order_by: sort.id, order: sort.desc ? "desc" : "asc" })
					}
				},
				auth
			);
		},
		placeholderData: keepPreviousData
	});

	const columns: ColumnDef<typeof sortableTableFeatures, UserRow>[] = [
		{
			accessorKey: "first_name",
			header: ({ column }) => <TableSortableHeader column={column} label={t("users:columns.name")} />,
			cell: ({ row }) => {
				const user = row.original;
				if (user.email_invitation_id) {
					return <span className="text-foreground-muted">{user.email_invitation_email}</span>;
				}
				return (
					<div className="flex items-center gap-3">
						<UserAvatarRaw user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />
						<span className="font-medium">
							{user.first_name} {user.last_name}
						</span>
					</div>
				);
			}
		},
		{
			accessorKey: "user_status",
			header: t("users:columns.status"),
			cell: ({ row }) => {
				if (row.original.email_invitation_id && row.original.email_invitation_expires && new Date(row.original.email_invitation_expires) < new Date()) {
					return <Badge variant="danger">{t("users:invitation.expired")}</Badge>;
				}
				const status = row.original.email_invitation_id ? "invited" : row.original.user_status;
				return <Badge variant={statusVariant[status?.toLowerCase()] ?? "gray"}>{status}</Badge>;
			}
		},
		{
			accessorKey: "user_last_login",
			header: ({ column }) => <TableSortableHeader column={column} label={t("users:columns.last-login")} />,
			cell: ({ row }) => {
				const lastLogin = row.original.user_last_login;
				return <span className="text-foreground-muted">{lastLogin ? formatDate(lastLogin, undefined, { hour: true, minute: true }) : "—"}</span>;
			}
		},
		...(auth.hasPermission("users:create")
			? [
					{
						id: "actions",
						header: "",
						cell: ({ row }) =>
							row.original.email_invitation_id && row.original.email_invitation_email ? (
								<div className="flex justify-end">
									<InvitationActions invitationId={row.original.email_invitation_id} email={row.original.email_invitation_email} />
								</div>
							) : null
					} satisfies ColumnDef<typeof sortableTableFeatures, UserRow>
				]
			: [])
	];

	const table = useTable({
		features: sortableTableFeatures,
		data: userPage?.data ?? [],
		columns,
		state: { sorting },
		onSortingChange: setSorting,
		manualSorting: true
	});

	const rows = table.getRowModel().rows;
	const totalUsers = userPage?.meta.count ?? 0;
	const pageCount = Math.ceil(totalUsers / PAGE_SIZE);
	const rangeStart = totalUsers === 0 ? 0 : pageIndex * PAGE_SIZE + 1;
	const rangeEnd = Math.min((pageIndex + 1) * PAGE_SIZE, totalUsers);
	const previousPageDisabled = pageIndex === 0 || isFetching;
	const nextPageDisabled = pageIndex >= pageCount - 1 || isFetching;

	const pageLinks: (number | "ellipsis")[] = [];
	if (pageCount <= 7) {
		for (let page = 0; page < pageCount; page++) {
			pageLinks.push(page);
		}
	} else {
		pageLinks.push(0);
		if (pageIndex > 2) {
			pageLinks.push("ellipsis");
		}

		const firstNearbyPage = Math.max(1, pageIndex - 1);
		const lastNearbyPage = Math.min(pageCount - 2, pageIndex + 1);
		for (let page = firstNearbyPage; page <= lastNearbyPage; page++) {
			pageLinks.push(page);
		}

		if (pageIndex < pageCount - 3) {
			pageLinks.push("ellipsis");
		}
		pageLinks.push(pageCount - 1);
	}

	return (
		<Card className="w-full">
			<CardContent className="space-y-4 pt-6">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="relative w-full max-w-xs">
						<Search className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
						<SearchBar containerClassName="hidden lg:flex" ref={searchBarRef} onSearch={setSearch} loading={isFetching} />
					</div>
					{auth.hasPermission("users:create") && <InviteUserDialog />}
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
						{rows.length > 0 ? (
							rows.map((row) =>
								row.original.email_invitation_id ? (
									<TableRow key={row.original.email_invitation_id}>
										{row.getAllCells().map((cell) => (
											<TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
										))}
									</TableRow>
								) : (
									<UserDialog
										key={row.original.user_id}
										user={row.original}
										trigger={
											<TableRow className="hover:bg-background-elevated cursor-pointer">
												{row.getAllCells().map((cell) => (
													<TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
												))}
											</TableRow>
										}
									/>
								)
							)
						) : (
							<TableRow>
								<TableCell colSpan={columns.length} className="text-foreground-muted h-24 text-center">
									{isFetching ? t("users:loading") : t("users:not-found")}
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>

				<div className="flex items-center justify-between">
					<span className="text-foreground-muted text-sm">{t("users:pagination.showing", { rangeStart, rangeEnd, total: totalUsers })}</span>
					<Pagination className="mx-0 w-auto justify-end">
						<PaginationContent>
							<PaginationItem>
								<PaginationPrevious
									text=""
									onClick={(event) => {
										event.preventDefault();
										setPageIndex((page) => Math.max(0, page - 1));
									}}
									aria-disabled={previousPageDisabled}
									className={cn(previousPageDisabled && "pointer-events-none opacity-50")}
								/>
							</PaginationItem>
							{pageLinks.map((page, index) =>
								page === "ellipsis" ? (
									<PaginationItem key={`ellipsis-${index}`}>
										<PaginationEllipsis />
									</PaginationItem>
								) : (
									<PaginationItem key={page}>
										<PaginationLink
											isActive={page === pageIndex}
											onClick={(event) => {
												event.preventDefault();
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
									onClick={(event) => {
										event.preventDefault();
										setPageIndex((page) => page + 1);
									}}
									aria-disabled={nextPageDisabled}
									className={cn(nextPageDisabled && "pointer-events-none opacity-50")}
								/>
							</PaginationItem>
						</PaginationContent>
					</Pagination>
				</div>
			</CardContent>
		</Card>
	);
}
