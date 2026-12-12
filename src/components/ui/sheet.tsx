// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog";
import { LucideProps, XIcon } from "lucide-react";

import { cn } from "@/lib/common/utils";
import { useTheme } from "@/context/theme";
import { isTauri, titlebarCompensationValue, titlebarHeight } from "@/lib/common/platform";

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
	return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
	return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
	return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
	return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
	const { darkSidebarAndTopbar } = useTheme();

	return (
		<SheetPrimitive.Backdrop
			data-slot="sheet-overlay"
			style={{ top: titlebarCompensationValue }}
			className={cn(
				"data-open:animate-in data-closed:animate-out data-closed:fade-out-0 data-open:fade-in-0 fixed inset-0 z-50 backdrop-blur-[2px]",
				darkSidebarAndTopbar ? "bg-black/10" : "bg-background-surface/50",
				className
			)}
			{...props}
		/>
	);
}

function SheetContent({
	className,
	containerClassName,
	children,
	side = "right",
	closeIcon: CloseIcon,
	hasCloseIcon = true,
	...props
}: SheetPrimitive.Popup.Props & {
	containerClassName?: string;
	side?: "top" | "right" | "bottom" | "left" | "center";
	closeIcon?: React.ForwardRefExoticComponent<Omit<LucideProps, "ref"> & React.RefAttributes<SVGSVGElement>>;
	hasCloseIcon?: boolean;
}) {
	return (
		<SheetPortal>
			<SheetOverlay />
			<SheetPrimitive.Popup
				data-slot="sheet-content"
				data-side={side}
				style={
					side === "center"
						? { top: titlebarCompensationValue }
						: { top: titlebarCompensationValue, height: isTauri ? `calc(100vh - var(--spacing) * ${titlebarHeight})` : "100dvh" }
				}
				className={cn(
					"data-open:animate-in data-closed:animate-out fixed z-50 pt-[calc(0.5rem+env(safe-area-inset-top))] pr-[calc(0.5rem+env(safe-area-inset-right))] pb-[calc(0.5rem+env(safe-area-inset-bottom))] pl-[calc(0.5rem+env(safe-area-inset-left))] transition sm:pt-[calc(1.5rem+env(safe-area-inset-top))] sm:pr-[calc(1.5rem+env(safe-area-inset-right))] sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pl-[calc(1.5rem+env(safe-area-inset-left))]",
					"data-open:duration-150 data-open:ease-out",
					"data-closed:duration-100 data-closed:ease-in",
					"data-[side=right]:data-closed:slide-out-to-right-full data-[side=right]:data-open:slide-in-from-right-full data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-full data-[side=right]:sm:max-w-2xl",
					"data-[side=left]:data-closed:slide-out-to-left-full data-[side=left]:data-open:slide-in-from-left-full data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:sm:max-w-xl",
					"data-[side=top]:data-closed:slide-out-to-top-full data-[side=top]:data-open:slide-in-from-top-full data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto",
					"data-[side=bottom]:data-closed:slide-out-to-bottom-full data-[side=bottom]:data-open:slide-in-from-bottom-full data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:h-auto",
					"data-[side=center]:data-closed:fade-out-0 data-[side=center]:data-open:fade-in-0 data-[side=center]:data-closed:zoom-out-95 data-[side=center]:data-open:zoom-in-95 data-[side=center]:inset-x-0 data-[side=center]:bottom-0 data-[side=center]:m-auto data-[side=center]:h-fit data-[side=center]:w-full data-[side=center]:max-w-[calc(100%-2rem)] data-[side=center]:sm:max-w-6xl",
					containerClassName
				)}
				{...props}
			>
				<div className={cn("bg-background relative flex h-full w-full flex-col rounded-xl border shadow-lg", className)}>
					{children}
					{hasCloseIcon && (
						<SheetPrimitive.Close
							data-slot="sheet-close"
							className="ring-offset-background focus:ring-ring bg-secondary absolute top-4 right-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none"
						>
							{typeof CloseIcon !== "undefined" ? <CloseIcon className="size-4" /> : <XIcon className="size-4" />}
							<span className="sr-only">Close</span>
						</SheetPrimitive.Close>
					)}
				</div>
			</SheetPrimitive.Popup>
		</SheetPortal>
	);
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
	return <div data-slot="sheet-header" className={cn("flex flex-col gap-1.5 p-4", className)} {...props} />;
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
	return <div data-slot="sheet-footer" className={cn("mt-auto flex flex-col gap-2 p-4", className)} {...props} />;
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
	return <SheetPrimitive.Title data-slot="sheet-title" className={cn("text-foreground font-semibold", className)} {...props} />;
}

function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
	return <SheetPrimitive.Description data-slot="sheet-description" className={cn("text-muted-foreground text-sm", className)} {...props} />;
}

export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription };
