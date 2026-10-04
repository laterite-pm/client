// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn } from "@/lib/common/utils";
import SearchBar from "@/components/ui/searchbar";
import { ScrollArea } from "@/components/ui/scroll-area";

interface GroupedSelectionGroup {
	value: string;
	label: string;
	count: number;
}

interface GroupedSelectionPanelProps {
	groups: GroupedSelectionGroup[];
	selectedGroup?: string;
	onGroupChange: (group: string) => void;
	onSearchChange: (search: string) => void;
	children: React.ReactNode;
	className?: string;
	contentClassName?: string;
}

export function GroupedSelectionPanel({ groups, selectedGroup, onGroupChange, onSearchChange, children, className, contentClassName }: GroupedSelectionPanelProps) {
	return (
		<div className={cn("bg-background flex h-100 min-h-100 flex-col overflow-hidden rounded-lg border", className)}>
			<div className="p-2">
				<SearchBar onSearch={onSearchChange} debounceDelay={0} />
			</div>

			<div className="flex min-h-0 flex-1 flex-col border-t md:flex-row">
				{groups.length > 1 && (
					<div className="bg-background-surface/60 border-border/40 flex w-full shrink-0 overflow-x-auto border-b md:h-full md:w-max md:max-w-60 md:min-w-50 md:flex-col md:overflow-x-visible md:border-e md:border-b-0">
						{groups.map((group) => (
							<button
								key={group.value}
								type="button"
								disabled={group.count === 0}
								onClick={() => onGroupChange(group.value)}
								className={cn(
									"border-border/40 flex min-w-max items-center justify-between gap-8 border-r px-4 py-2 text-left transition-colors md:w-full md:border-r-0 md:border-b",
									selectedGroup === group.value ? "bg-primary/10 text-primary" : "hover:bg-background-elevated cursor-pointer",
									group.count === 0 && "cursor-default opacity-20"
								)}
							>
								<span className={cn("text-sm capitalize", selectedGroup === group.value && "font-medium")}>{group.label}</span>
								<span className="text-xs">{group.count}</span>
							</button>
						))}
					</div>
				)}

				<ScrollArea className="min-h-0 min-w-0 flex-1">
					<div className={cn("min-h-full", contentClassName)}>{children}</div>
				</ScrollArea>
			</div>
		</div>
	);
}
