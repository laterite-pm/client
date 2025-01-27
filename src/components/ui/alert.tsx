// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/common/utils";

const alertVariants = cva(
	"group/alert relative grid w-full gap-0.5 rounded-lg border px-2.5 py-2 text-left text-sm has-data-[slot=alert-action]:relative has-data-[slot=alert-action]:pr-18 has-[>svg]:grid-cols-[auto_1fr] has-[>svg]:gap-x-2 *:[svg]:self-center *:[svg]:text-current *:[svg:not([class*='size-'])]:size-4",
	{
		variants: {
			variant: {
				default: "bg-card text-card-foreground border-border *:data-[slot=alert-description]:text-foreground-muted",
				primary: "bg-primary/10 border-primary/20 text-primary-dark *:data-[slot=alert-description]:text-primary-dark/80",
				success: "bg-success/10 border-success/20 text-success-dark *:data-[slot=alert-description]:text-success-dark/80",
				danger: "bg-danger/10 border-danger/20 text-danger *:data-[slot=alert-description]:text-danger/80",
				warning: "bg-warning/10 border-warning/20 text-warning-dark *:data-[slot=alert-description]:text-warning-dark/80",
				info: "bg-info/10 border-info/20 text-info-dark *:data-[slot=alert-description]:text-info-dark/80",
				notice: "bg-notice/10 border-notice/20 text-notice-dark *:data-[slot=alert-description]:text-notice-dark/80"
			}
		},
		defaultVariants: {
			variant: "default"
		}
	}
);

function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>) {
	return <div data-slot="alert" role="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

function AlertTitle({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-title"
			className={cn("[&_a]:hover:text-foreground font-medium group-has-[>svg]/alert:col-start-2 [&_a]:underline [&_a]:underline-offset-3", className)}
			{...props}
		/>
	);
}

function AlertDescription({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-description"
			className={cn(
				"[&_a]:hover:text-foreground text-sm text-balance group-has-[>svg]/alert:col-start-2 md:text-pretty [&_a]:underline [&_a]:underline-offset-3 [&_p:not(:last-child)]:mb-4",
				className
			)}
			{...props}
		/>
	);
}

function AlertAction({ className, ...props }: React.ComponentProps<"div">) {
	return <div data-slot="alert-action" className={cn("absolute top-2 right-2", className)} {...props} />;
}

export { Alert, AlertTitle, AlertDescription, AlertAction };
