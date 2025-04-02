// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { forwardRef, useMemo } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { Loader2 } from "lucide-react";
import { cn, iconExists } from "@/lib/common/utils";
import { useCustomColorStyle } from "@/lib/common/color";
import { useRender } from "@base-ui/react/use-render";

const badgeVariants = cva(
	"border relative inline-flex items-center border-transparent rounded-md border px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
	{
		variants: {
			variant: {
				default: "bg-primary/10 border-primary/20 text-primary",
				success: "bg-success/10 border-success/20 text-success",
				danger: "bg-danger/10 border-danger/20 text-danger",
				warning: "bg-warning/10 border-warning/20 text-warning-dark",
				info: "bg-info/10 border-info/20 text-info",
				gray: "bg-background-elevated border-border/60",
				ghost: "text-foreground-muted border-input-border",
				outline: "text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground"
			},
			size: {
				default: "min-h-6",
				sm: "min-h-5 text-[10px] leading-3"
			}
		},
		defaultVariants: {
			variant: "default",
			size: "default"
		}
	}
);

export type BadgeVariant = VariantProps<typeof badgeVariants>;

interface BadgeProps extends React.ComponentPropsWithoutRef<"span">, BadgeVariant {
	color?: string;
	icon?: IconName;
	loading?: boolean;
}

const Badge = forwardRef<HTMLSpanElement, BadgeProps>(({ color, className, variant, children, icon, loading = false, size, ...props }, ref) => {
	const style = useCustomColorStyle(color);

	const checkedIcon = useMemo(() => {
		if (icon && iconExists(icon)) return icon;
		return undefined;
	}, [icon]);

	return useRender({
		ref,
		defaultTagName: "span",
		props: {
			...props,
			style,
			"data-slot": "badge",
			className: cn(badgeVariants({ variant, size }), className, loading && "min-w-15"),
			children: (
				<>
					{loading && (
						<span className="absolute inset-0 flex items-center justify-center">
							<Loader2 className={cn("h-5 w-5 animate-spin", size === "sm" && "h-4 w-4")} />
						</span>
					)}

					{checkedIcon && !loading && <DynamicIcon className="text-inherit" name={checkedIcon} />}

					{children}
				</>
			)
		}
	});
});

Badge.displayName = "Badge";

export { Badge, badgeVariants };
