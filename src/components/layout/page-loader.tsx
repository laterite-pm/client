// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn } from "@/lib/common/utils";
import { Loader } from "@/components/ui/loader";

interface PageLoaderProps {
	className?: string;
	error?: string;
	fallbackColors?: boolean;
}

const PageLoader: React.FC<PageLoaderProps> = ({ error, fallbackColors, className }) => {
	return (
		<div className={cn("h-screen w-screen transition duration-200", className)}>
			<div className={cn("bg-background flex h-full w-full items-center justify-center transition duration-500", fallbackColors && "bg-black!")}>
				<Loader className={cn("transition", fallbackColors && "fill-white!")} />

				<div className="absolute right-0 bottom-0 left-0 flex h-20 items-center justify-center">{typeof error !== "undefined" && <p>{error}</p>}</div>
			</div>
		</div>
	);
};

export default PageLoader;
