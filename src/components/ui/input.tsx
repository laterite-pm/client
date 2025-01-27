// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import * as React from "react";
import { cn } from "@/lib/common/utils";
import { Input as InputPrimitive, InputProps as BaseUIInputProps } from "@base-ui/react/input";

interface InputProps extends BaseUIInputProps {
	error?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input({ className, type, error, ...props }, ref) {
	return (
		<InputPrimitive
			ref={ref}
			type={type}
			data-slot="input"
			className={cn(
				"border-input-border bg-input",
				"file:text-input-foreground",
				"placeholder:text-foreground/50",
				"focus-visible:ring-primary/20 focus-visible:border-primary",
				"flex h-9 w-full rounded-md border px-3 py-1 text-base shadow-xs",
				"transition-colors",
				"file:border-0 file:bg-transparent file:text-sm file:font-medium",
				"focus-visible:ring-3 focus-visible:outline-hidden",
				"disabled:cursor-not-allowed disabled:opacity-50",
				"md:text-sm",
				error && "ring-danger/20 border-danger focus-visible:ring-danger/20 focus-visible:border-danger ring-3 outline-hidden",
				className
			)}
			{...props}
		/>
	);
});
Input.displayName = "Input";

export { Input };
