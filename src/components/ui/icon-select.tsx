// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { DynamicIcon, IconName, iconNames } from "lucide-react/dynamic";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { Loader } from "@/components/ui/loader";

const CHUNK_SIZE = 120;

interface IconGridProps {
	value?: IconName | null;
	onSelect: (name: IconName) => void;
	renderElement?: React.ElementType<{ title: string; className: string; onClick: () => void; children: React.ReactNode }>;
}

export function IconGrid({ value, onSelect, renderElement }: IconGridProps) {
	const { t } = useTranslation("common");
	const Cell = renderElement ?? "button";
	const [searchQuery, setSearchQuery] = React.useState("");
	const [visibleIcons, setVisibleIcons] = React.useState<IconName[]>([]);
	const [currentChunk, setCurrentChunk] = React.useState(0);

	const filteredIcons = React.useMemo(() => {
		const query = searchQuery.trim().toLowerCase();
		if (!query) return iconNames;
		// Icons whose name starts with the query are the most likely match, so they come first.
		const startsWith = iconNames.filter((name) => name.startsWith(query));
		const contains = iconNames.filter((name) => !name.startsWith(query) && name.includes(query));
		return [...startsWith, ...contains];
	}, [searchQuery]);

	React.useEffect(() => {
		setVisibleIcons(filteredIcons.slice(0, CHUNK_SIZE));
		setCurrentChunk(1);
	}, [filteredIcons]);

	const loadMoreRef = useIntersectionObserver({
		onIntersect: () => {
			const nextChunk = filteredIcons.slice(currentChunk * CHUNK_SIZE, (currentChunk + 1) * CHUNK_SIZE);
			if (nextChunk.length > 0) {
				setVisibleIcons((prev) => [...prev, ...nextChunk]);
				setCurrentChunk((prev) => prev + 1);
			}
		}
	});

	return (
		<div className="flex flex-col">
			<div className="relative border-b p-2">
				<Search className="text-foreground/50 pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2" />
				<Input
					autoFocus
					type="text"
					placeholder={t("icon-picker.search")}
					className="h-8 pr-8 pl-8"
					value={searchQuery}
					onChange={(e) => setSearchQuery(e.target.value)}
					onKeyDown={(e) => e.stopPropagation()}
				/>
				{searchQuery && (
					<button
						type="button"
						aria-label={t("icon-picker.clear")}
						className="text-foreground/50 hover:text-foreground absolute top-1/2 right-4 -translate-y-1/2 cursor-pointer"
						onClick={() => setSearchQuery("")}
					>
						<X className="size-4" />
					</button>
				)}
			</div>

			<ScrollArea className="h-72">
				{filteredIcons.length === 0 ? (
					<p className="text-foreground-muted p-6 text-center text-sm">{t("icon-picker.no-results", { query: searchQuery.trim() })}</p>
				) : (
					<div className="grid grid-cols-7 gap-1 p-2">
						{visibleIcons.map((name) => (
							<Cell
								key={name}
								title={name}
								className={cn(
									"hover:bg-background-surface flex size-9 cursor-pointer items-center justify-center rounded-md transition-colors",
									value === name && "bg-primary/10 text-primary ring-primary ring-1"
								)}
								onClick={() => onSelect(name)}
							>
								<DynamicIcon name={name} className="size-4.5" />
							</Cell>
						))}

						{visibleIcons.length < filteredIcons.length && (
							<div ref={loadMoreRef} className="col-span-7 flex h-10 items-center justify-center">
								<Loader />
							</div>
						)}
					</div>
				)}
			</ScrollArea>
		</div>
	);
}

interface IconSelectorProps {
	value?: IconName | null;
	onSelect?: (iconName: IconName) => void;
}

export function IconSelector({ value, onSelect }: IconSelectorProps) {
	const { t } = useTranslation("common");
	const [open, setOpen] = React.useState(false);
	const [selectedIcon, setSelectedIcon] = React.useState<IconName | null>(value ?? null);

	React.useEffect(() => {
		if (value !== undefined) setSelectedIcon(value);
	}, [value]);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={<Button type="button" variant="outline" className="bg-input flex w-60 justify-between font-normal" contentClassName="w-full justify-between" />}
			>
				{selectedIcon ? (
					<span className="flex min-w-0 items-center gap-2">
						<DynamicIcon name={selectedIcon} className="size-4 shrink-0" />
						<span className="truncate">{selectedIcon.replace(/-/g, " ")}</span>
					</span>
				) : (
					<span className="text-foreground/50">{t("icon-picker.select")}</span>
				)}
				<ChevronDown className="size-4 shrink-0 opacity-50" />
			</PopoverTrigger>

			<PopoverContent className="w-80 p-0" align="start">
				<IconGrid
					value={selectedIcon}
					onSelect={(name) => {
						setSelectedIcon(name);
						onSelect?.(name);
						setOpen(false);
					}}
				/>
			</PopoverContent>
		</Popover>
	);
}
