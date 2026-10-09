// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useAuth } from "@auth";
import { fetch as fetchList } from "@fetch";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { CollaboratorsPagination } from "@/components/projects/collaborators/collaborators-pagination";
import { RoleDialog } from "@/components/settings/role-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import SearchBar from "@/components/ui/searchbar";
import { useShortcut } from "@/context/shortcuts";
import { Role } from "@/lib/common/server/entity-types";
import ProjectIcon from "@/components/projects/project-icon";

const PAGE_SIZE = 10;

interface RolesTableProps {
	associatedType?: Role["role_association_type"];
	associatedId?: string;
}

export function RolesTable({ associatedType, associatedId }: RolesTableProps) {
	const { t } = useTranslation();
	const auth = useAuth();
	const searchBarRef = useRef<HTMLInputElement>(null);
	const [search, setSearch] = useState("");
	const [sortColumn, setSortColumn] = useState<"role_name" | "role_association_type">("role_name");
	const [sortDescending, setSortDescending] = useState(false);
	const [pageIndex, setPageIndex] = useState(0);

	useShortcut("local-search", () => {
		searchBarRef.current?.focus();
	});

	useEffect(() => {
		setPageIndex(0);
	}, [search]);

	const { data, isFetching } = useQuery({
		queryKey: ["roles", associatedId],
		queryFn: () => fetchList<Role>({ method: "GET", url: "/roles", params: { role_associated_id: associatedId } }, auth)
	});

	const roles = (data ?? [])
		.filter((role) => (associatedType === undefined || role.role_association_type === associatedType) && role.role_name.toLowerCase().includes(search.toLowerCase()))
		.sort((a, b) => {
			const order = (a[sortColumn] ?? "").localeCompare(b[sortColumn] ?? "");
			return sortDescending ? -order : order;
		});

	const pageRoles = roles.slice(pageIndex * PAGE_SIZE, (pageIndex + 1) * PAGE_SIZE);

	function toggleSort(column: "role_name" | "role_association_type") {
		if (column === sortColumn) {
			setSortDescending(!sortDescending);
		} else {
			setSortColumn(column);
			setSortDescending(false);
		}
	}

	function sortIcon(column: "role_name" | "role_association_type") {
		if (column !== sortColumn) {
			return <ChevronsUpDown className="size-3.5 opacity-50" />;
		}
		return sortDescending ? <ArrowDown className="size-3.5" /> : <ArrowUp className="size-3.5" />;
	}

	return (
		<>
			<SearchBar containerClassName="w-full max-w-xs" ref={searchBarRef} onSearch={setSearch} loading={isFetching} />

			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>
							<Button variant="ghost" size="sm" className="-ml-2 h-8" onClick={() => toggleSort("role_name")}>
								{t("common:name")}
								{sortIcon("role_name")}
							</Button>
						</TableHead>
						{associatedType === undefined && (
							<TableHead>
								<Button variant="ghost" size="sm" className="-ml-2 h-8" onClick={() => toggleSort("role_association_type")}>
									{t("roles:association-type")}
									{sortIcon("role_association_type")}
								</Button>
							</TableHead>
						)}
					</TableRow>
				</TableHeader>

				<TableBody>
					{pageRoles.length > 0 ? (
						pageRoles.map((role) => (
							<RoleDialog
								key={role.role_id}
								role={role}
								associatedType={associatedType}
								associatedId={associatedId}
								trigger={
									<TableRow className="hover:bg-background-elevated cursor-pointer">
										<TableCell className="font-medium">{role.role_name}</TableCell>
										{associatedType === undefined && (
											<TableCell>
												{role.project_name && role.role_associated_id ? (
													<span className="flex items-center gap-1.5">
														{t("roles:only-in-project")}
														<Link
															to="/app/projects/$project_id"
															params={{ project_id: role.role_associated_id }}
															onClick={(event) => event.stopPropagation()}
														>
															<Badge size="sm" variant="gray" className="zhover:bg-background-surface pl-0.5">
																<ProjectIcon size="small" icon={role.project_icon ?? undefined} color={role.project_color ?? undefined} />
																{role.project_name}
															</Badge>
														</Link>
													</span>
												) : (
													t(`roles:association-types.${role.role_association_type ?? "global"}`)
												)}
											</TableCell>
										)}
									</TableRow>
								}
							/>
						))
					) : (
						<TableRow>
							<TableCell colSpan={2} className="text-foreground-muted h-24 text-center">
								{isFetching ? t("common:loading") : t("roles:not-found")}
							</TableCell>
						</TableRow>
					)}
				</TableBody>
			</Table>

			<CollaboratorsPagination total={roles.length} pageSize={PAGE_SIZE} pageIndex={pageIndex} setPageIndex={setPageIndex} isFetching={isFetching} />
		</>
	);
}
