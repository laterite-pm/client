// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { DynamicIcon, IconName } from "lucide-react/dynamic";

import { cn } from "@/lib/common/utils";
import { Loader2, LucideProps } from "lucide-react";

const buttonVariants = cva(
	"inline-flex items-center border border-transparent justify-center gap-2 whitespace-nowrap rounded-lg text-sm max-sm:text-xs font-medium transition duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 relative cursor-pointer",
	{
		variants: {
			variant: {
				default: "bg-primary-button-background text-primary-foreground font-semibold shadow-sm inset-shadow-[0_1px_0_rgb(255_255_255/0.35),0_-1px_0_rgb(0_0_0/0.18)] hover:brightness-110 active:brightness-95",
				surface: "bg-background-surface shadow-xs hover:bg-background-elevated border",
				elevated: "bg-background-elevated shadow-xs inset-shadow-[0_1px_0_rgb(255_255_255/0.06)] hover:bg-background-elevated/60 border",
				destructive: "bg-danger text-danger-foreground font-semibold shadow-sm inset-shadow-[0_1px_0_rgb(255_255_255/0.35),0_-1px_0_rgb(0_0_0/0.18)] hover:brightness-110 active:brightness-95",
				outline: "border-input-border hover:bg-background-elevated",
				"danger-outline": "border-danger hover:bg-danger/10 text-danger",
				ghost: "hover:bg-background-elevated",
				"ghost-muted": "hover:bg-background-elevated text-foreground-muted hover:text-foreground",
				link: "text-primary underline-offset-4 hover:underline"
			},
			size: {
				default: "h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
				xs: "h-6 gap-1 px-2 text-xs rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
				sm: "h-7 gap-1 px-2.5 text-[0.8rem] rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
				lg: "h-9 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2",
				icon: "size-8",
				"icon-xs": "size-6 rounded-lg [&_svg:not([class*='size-'])]:size-3",
				"icon-sm": "size-7 rounded-lg [&_svg:not([class*='size-'])]:size-3.5",
				"icon-lg": "size-9 [&_svg:not([class*='size-'])]:size-4.5"
			}
		},
		defaultVariants: {
			variant: "default",
			size: "default"
		}
	}
);

export interface ButtonProps extends ButtonPrimitive.Props, VariantProps<typeof buttonVariants> {
	iconClassName?: string;
	contentClassName?: string;
	asChild?: boolean;
	loading?: boolean;
	icon?: React.ForwardRefExoticComponent<Omit<LucideProps, "ref"> & React.RefAttributes<SVGSVGElement>> | IconName;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
	({ className, contentClassName, iconClassName, variant, size, asChild = false, loading = false, icon: Icon, ...props }, ref) => {
		return (
			<ButtonPrimitive className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>
				{loading && (
					<span className="absolute inset-0 flex items-center justify-center">
						<Loader2 className="h-5 w-5 animate-spin" />
					</span>
				)}

				{typeof Icon !== "undefined" && !loading && (
					<>{typeof Icon === "string" ? <DynamicIcon name={Icon} className={cn(iconClassName)} /> : <Icon className={cn(iconClassName)} />}</>
				)}

				{props.children && (
					<span className={cn("flex items-center gap-2 transition-opacity duration-100 ease-in-out", loading ? "opacity-0" : "opacity-100", contentClassName)}>
						{props.children}
					</span>
				)}
			</ButtonPrimitive>
		);
	}
);

Button.displayName = "Button";

export { Button, buttonVariants };
