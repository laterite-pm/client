// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";

import { cn } from "@/lib/common/utils";

interface TextareaProps extends React.ComponentProps<"textarea"> {
	error?: boolean;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ className, error, ...props }, ref) {
	return (
		<textarea
			ref={ref}
			data-slot="textarea"
			className={cn(
				"border-input-border bg-transparent",
				"placeholder:text-foreground/50",
				"focus-visible:ring-primary/20 focus-visible:border-primary",
				"focus-visible:ring-3 focus-visible:outline-hidden",
				"flex field-sizing-content min-h-16 w-full rounded-md border px-3 py-2 text-base shadow-xs",
				"transition-[color,box-shadow]",
				"outline-none",
				"disabled:cursor-not-allowed disabled:opacity-50",
				"md:text-sm",
				"aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40 aria-invalid:border-destructive",
				"bg-input",
				error && "ring-danger/20 border-danger focus-visible:ring-danger/20 focus-visible:border-danger ring-3 outline-hidden",
				className
			)}
			{...props}
		/>
	);
});

Textarea.displayName = "Textarea";

export { Textarea };
