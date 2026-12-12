// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useRef } from "react";
import TopBar, { TopBarProps } from "./topbar";
import { cn } from "@/lib/common/utils";
import { Loader } from "@/components/ui/loader";

/**
 * Props for the Page component that controls the layout and content of a page.
 */
interface PageProps {
	/**
	 * Component to render in the left section of the topbar.
	 */
	topbarLeft?: TopBarProps["left"];

	/**
	 * Component to render in the center section of the topbar.
	 * If undefined, displays breadcrumbs navigation using breadcrumbsTitle.
	 */
	topbarCenter?: TopBarProps["center"];

	/**
	 * Component to render in the right section of the topbar.
	 * @default undefined
	 */
	topbarRight?: TopBarProps["right"];

	/**
	 * The main content of the page.
	 */
	children: React.ReactNode;

	/**
	 * Additional CSS class name(s) to apply to the page container.
	 */
	className?: string;

	/**
	 * If the default padding is enabled. Set to false to disable
	 */
	defaultPadding?: boolean;

	/**
	 * Displays a fullscreen loader over the page when set to true
	 */
	loading?: boolean;
}

const Page: React.FC<PageProps> = ({ children, topbarLeft, topbarCenter, topbarRight, className, defaultPadding = true, loading = false }) => {
	const pageRef = useRef<HTMLDivElement>(null);

	return (
		<div className="relative flex h-full flex-col">
			<TopBar className="z-20" left={topbarLeft} center={topbarCenter} right={topbarRight} />

			<div
				ref={pageRef}
				className={cn(
					"min-h-0 w-full flex-1 overflow-auto",
					defaultPadding &&
						"pt-4 pr-[calc(0.5rem+env(safe-area-inset-right))] pb-[calc(0.5rem+env(safe-area-inset-bottom))] pl-[calc(0.5rem+env(safe-area-inset-left))] md:pt-5 md:pr-[calc(1.25rem+env(safe-area-inset-right))] md:pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pl-[calc(1.25rem+env(safe-area-inset-left))] lg:pt-10 lg:pr-[calc(2rem+env(safe-area-inset-right))] lg:pb-[calc(2.5rem+env(safe-area-inset-bottom))] lg:pl-[calc(2rem+env(safe-area-inset-left))]",
					className
				)}
			>
				{children}
			</div>

			{loading && (
				<div className="bg-background-surface/50 absolute flex h-full w-full items-center justify-center backdrop-blur-[2px]">
					<Loader />
				</div>
			)}
		</div>
	);
};

export default Page;
