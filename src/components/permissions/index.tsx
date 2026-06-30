// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { cn } from "@/lib/common/utils";
import { useTranslation } from "react-i18next";
import { GroupedSelectionPanel } from "@/components/ui/grouped-selection";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const matchesPermission = (search: string, scope: string, permission: string, t: (key: string) => string) => {
	if (!search.trim()) return true;
	const haystack = `${t(`${scope}.${permission}.title`)} ${t(`${scope}.${permission}.description`)} ${permission}`.toLowerCase();
	return haystack.includes(search.toLowerCase());
};

export type PermissionsScope = "global" | "project";

interface PermissionsSelectProps {
	scope?: PermissionsScope;
	defaultSelectedPermissions?: string[];
	lockedPermissions?: string[];
	onValueChange?: (selectedPermissions: string[]) => void;
}

export const PermissionsSelect: React.FC<PermissionsSelectProps> = ({ scope = "global", defaultSelectedPermissions = [], lockedPermissions = [], onValueChange }) => {
	const { t } = useTranslation("permissions");
	const auth = useAuth();
	const [selectedScope, setSelectedScope] = useState<string>();
	const [selectedPermissions, setSelectedPermissions] = useState<string[]>(defaultSelectedPermissions);
	const [search, setSearch] = useState("");

	useEffect(() => {
		onValueChange?.(selectedPermissions);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [selectedPermissions]);

	const { data: permissions } = useQuery({
		queryKey: ["permissions", scope],
		queryFn: () =>
			fetchSingle<Record<string, string[]>>(
				{
					method: "GET",
					url: "/permissions",
					params: {
						shape: "grouped",
						scope
					}
				},
				auth
			)
	});

	const groups = Object.entries(permissions ?? {});
	const activeScope = selectedScope && groups.some(([key]) => key === selectedScope) ? selectedScope : groups[0]?.[0];

	return (
		<GroupedSelectionPanel
			groups={groups.map(([key, scopePermissions]) => ({
				value: key,
				label: t(`${key}.label`),
				count: scopePermissions.filter((permission) => matchesPermission(search, key, permission, t)).length
			}))}
			selectedGroup={activeScope}
			onGroupChange={setSelectedScope}
			onSearchChange={setSearch}
		>
			{activeScope && permissions?.[activeScope].filter((p) => matchesPermission(search, activeScope, p, t)).length === 0 ? (
				<div className="text-muted-foreground flex h-full items-center justify-center px-4 py-8 text-center text-sm">{t("search.no_results")}</div>
			) : (
				activeScope &&
				permissions?.[activeScope]
					.filter((p) => matchesPermission(search, activeScope, p, t))
					.map((p) => {
						const permissionKey = `${activeScope}:${p}`;
						const isSelected = selectedPermissions.includes(permissionKey);

						if (lockedPermissions.includes(permissionKey)) {
							return (
								<div
									key={permissionKey}
									aria-disabled
									className="border-border/40 border-l-primary bg-primary/5 flex w-full cursor-not-allowed flex-col border-b border-l-2 px-4 py-2"
								>
									<div className="flex items-center justify-between gap-2">
										<span className="text-primary-dark text-sm font-medium">{t(`${activeScope}.${p}.title`)}</span>
										<Tooltip>
											<TooltipTrigger asChild>
												<Badge size="sm" icon="git-fork">
													{t("inherited.label")}
												</Badge>
											</TooltipTrigger>
											<TooltipContent>{t("inherited.description")}</TooltipContent>
										</Tooltip>
									</div>
									<span className="text-xs">{t(`${activeScope}.${p}.description`)}</span>
								</div>
							);
						}

						return (
							<div
								key={permissionKey}
								onClick={() => {
									setSelectedPermissions((p) => {
										if (isSelected) {
											return p.filter((key) => key !== permissionKey);
										}
										return [...p, permissionKey];
									});
								}}
								className={cn(
									"border-border/40 flex w-full cursor-pointer flex-col border-b px-4 py-2",
									isSelected ? "border-l-primary bg-primary/10 border-l-2" : "hover:bg-background-surface"
								)}
							>
								<span className={cn("text-sm font-medium", isSelected && "text-primary")}>{t(`${activeScope}.${p}.title`)}</span>
								<span className="text-xs">{t(`${activeScope}.${p}.description`)}</span>
							</div>
						);
					})
			)}
		</GroupedSelectionPanel>
	);
};
