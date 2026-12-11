// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Link, LinkProps } from "@tanstack/react-router";
import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/common/utils";

interface MenuProps {
	children?: React.ReactNode;
	className?: string;
}

export const Menu: React.FC<MenuProps> = ({ children, className }) => {
	return <div className={cn("flex w-full flex-col gap-2", className)}>{children}</div>;
};

interface MenuSectionProps {
	children?: React.ReactNode;
	label?: string;
}

export const MenuSection: React.FC<MenuSectionProps> = ({ children, label }) => {
	return (
		<div className="flex w-full flex-col items-start gap-2">
			{label && <span className="text-2xs text-foreground-muted p-1.5 uppercase">{label}</span>}
			{children}
		</div>
	);
};

interface MenuItemProps {
	children: React.ReactNode;
	icon: IconName;
	to: LinkProps["to"];
	params?: LinkProps["params"];
	collapsed?: boolean;
	onClick?: () => void;
	exactActiveMatch?: boolean;
	suppressActive?: boolean;
}

export const MenuItem: React.FC<MenuItemProps> = ({ children, icon, to, params, collapsed = false, onClick, exactActiveMatch = true, suppressActive = false }) => {
	return (
		<Link
			to={to}
			params={params}
			activeOptions={{ exact: exactActiveMatch }}
			className={cn("relative flex h-8 items-center justify-start gap-8 overflow-hidden rounded-md border p-1.5 transition-[width,background-color,border-color]", collapsed ? "w-8" : "w-full")}
			activeProps={{ className: suppressActive ? "border-transparent hover:bg-sidebar-highlight cursor-pointer" : "border-border bg-sidebar-highlight" }}
			inactiveProps={{ className: "border-transparent hover:bg-sidebar-highlight cursor-pointer" }}
			onClick={onClick}
		>
			<Tooltip delayDuration={200}>
				<TooltipTrigger>
					<DynamicIcon name={icon} size={18} />
				</TooltipTrigger>
				<TooltipContent side="right" sideOffset={5} className={collapsed ? "" : "hidden"}>
					<p>{children}</p>
				</TooltipContent>
			</Tooltip>

			<span className={cn("absolute left-8 text-sm font-medium", collapsed ? "opacity-0" : "opacity-100")}>{children}</span>
		</Link>
	);
};
