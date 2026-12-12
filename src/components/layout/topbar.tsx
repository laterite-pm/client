// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Fragment } from "react";
import { ArrowLeft, ArrowRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Link, MakeRouteMatchUnion, useRouter, useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { useSidebar } from "@/context/sidebar";
import { Separator } from "../ui/separator";
import { isTauri } from "@/lib/common/platform";
import { Button } from "../ui/button";
import { useTheme } from "@/context/theme";

export interface TopBarProps {
	/**
	 * Component to render in the left section of the topbar.
	 */
	left?: React.ReactNode;

	/**
	 * Component to render in the center section of the topbar.
	 * If undefined, displays breadcrumbs navigation using breadcrumbsTitle.
	 */
	center?: React.ReactNode;

	/**
	 * Component to render in the right section of the topbar.
	 * @default undefined
	 */
	right?: React.ReactNode;
	className?: string;
}

const TopBar: React.FC<TopBarProps> = ({ left, right, className }) => {
	const { open: sidebarOpen, setOpen: setSidebarOpen } = useSidebar();
	const { darkSidebarAndTopbar, activeThemeDefinition } = useTheme();
	const darkVariant = darkSidebarAndTopbar ? activeThemeDefinition?.default.dark : undefined;
	const hasBreadcrumbs = useRouterState({ select: (state) => state.matches.some((match) => match.staticData?.crumb) });

	// The web version always shows the sidebar toggle, the desktop app has nothing to show without content.
	if (isTauri && !left && !right && !hasBreadcrumbs) {
		return null;
	}

	return (
		<>
			{darkVariant && activeThemeDefinition && <style>{`.themevariant-${darkVariant} {${activeThemeDefinition[darkVariant].definition}}`}</style>}
			<div
				className={cn(
					"bg-background-surface flex shrink-0 justify-between border-b pt-[env(safe-area-inset-top)] pr-[calc(1.25rem+env(safe-area-inset-right))] pl-[calc(1.25rem+env(safe-area-inset-left))] transition-colors md:pr-[calc(2rem+env(safe-area-inset-right))] md:pl-[calc(2rem+env(safe-area-inset-left))]",
					darkVariant && `themevariant-${darkVariant} dark`,
					className
				)}
			>
				<div className="flex h-12 items-center">
					{!isTauri && (
						<>
							<Button
								onClick={() => setSidebarOpen(!sidebarOpen)}
								size="icon-sm"
								variant="ghost"
								className="text-foreground"
								icon={sidebarOpen ? PanelLeftClose : PanelLeftOpen}
								aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
							/>
							{(left || hasBreadcrumbs) && (
								<div className={cn("flex h-full items-center px-2 py-4", !left && "hidden sm:flex")}>
									<Separator orientation="vertical" className="h-full" />
								</div>
							)}
						</>
					)}
					{left ? left : <TopBarBreadcrumbs />}
				</div>

				<div className="flex items-center justify-end">{right && right}</div>
			</div>
		</>
	);
};

export const TopBarNavigation = () => {
	const router = useRouter();

	return (
		<div className="flex items-center gap-2">
			<ArrowLeft className={cn(router.history.length < 1 ? "pointer-events-none opacity-50" : "cursor-pointer")} onClick={() => router.history.back()} size={18} />
			<ArrowRight
				className={cn(router.history.location.state.__TSR_index === router.history.length - 1 ? "pointer-events-none opacity-50" : "cursor-pointer")}
				onClick={() => router.history.forward()}
				size={18}
			/>
		</div>
	);
};

export const TopBarBreadcrumbs: React.FC = () => {
	const routerState = useRouterState();

	return (
		<ul className="hidden items-center justify-center gap-1 sm:flex">
			{routerState.matches.map(
				(match, i: number) =>
					match?.staticData?.crumb && (
						<Fragment key={i}>
							<li className="text-xs md:text-sm">
								<Link className="hover:bg-background-surface rounded p-1" to={match.pathname}>
									<BreadcrumbLabel match={match} />
								</Link>
							</li>
							<li className="text-xs last:hidden md:text-sm">/</li>
						</Fragment>
					)
			)}
		</ul>
	);
};

interface BreadcrumbLabelProps {
	match: MakeRouteMatchUnion;
}

const BreadcrumbLabel: React.FC<BreadcrumbLabelProps> = ({ match }) => {
	const { t } = useTranslation("breadcrumbs");

	if (match.loaderData && "project" in match.loaderData && match.loaderData.project) {
		return match.loaderData.project.project_name;
	}

	if (match.loaderData && "page" in match.loaderData && match.loaderData.page) {
		return match.loaderData.page.page_title;
	}

	return t(`${match.staticData.crumb}`);
};

export default TopBar;
