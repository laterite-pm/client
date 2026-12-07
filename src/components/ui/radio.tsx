// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Radio as RadioPrimitive } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";

import { cn } from "@/lib/common/utils";
import { CircleIcon } from "lucide-react";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/components/ui/field";

function RadioGroup({ className, ...props }: RadioGroupPrimitive.Props) {
	return <RadioGroupPrimitive data-slot="radio-group" className={cn("grid w-full gap-2", className)} {...props} />;
}

function RadioGroupItem({ className, ...props }: RadioPrimitive.Root.Props) {
	return (
		<RadioPrimitive.Root
			data-slot="radio-group-item"
			className={cn(
				"border-input-border text-primary dark:bg-input",
				"peer group/radio-group-item relative flex aspect-square size-4 shrink-0 rounded-full border",
				"after:absolute after:-inset-x-3 after:-inset-y-2",
				"outline-none",
				"focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-3",
				"disabled:cursor-not-allowed disabled:opacity-50",
				"aria-invalid:ring-danger/20 aria-invalid:border-danger dark:aria-invalid:ring-danger/40 dark:aria-invalid:border-danger/50 aria-invalid:ring-3",
				className
			)}
			{...props}
		>
			<RadioPrimitive.Indicator
				data-slot="radio-group-indicator"
				className={cn("text-primary group-aria-invalid/radio-group-item:text-danger", "flex size-4 items-center justify-center", className)}
			>
				<CircleIcon className="absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 fill-current" />
			</RadioPrimitive.Indicator>
		</RadioPrimitive.Root>
	);
}

interface RadioCardGroupProps extends Omit<RadioGroupPrimitive.Props, "children" | "onValueChange"> {
	children: React.ReactNode;
	onValueChange?: (value: string) => void;
}

function RadioCardGroup({ className, onValueChange, ...props }: RadioCardGroupProps) {
	return <RadioGroupPrimitive data-slot="radio-card-group" className={cn("grid gap-4", className)} onValueChange={onValueChange} {...props} />;
}

interface RadioGroupChoiceCardItemProps extends Omit<RadioPrimitive.Root.Props, "id"> {
	id: string;
	title: string;
	description: string;
}

function RadioCardGroupItem({ id, title, description, className, ...props }: RadioGroupChoiceCardItemProps) {
	return (
		<FieldLabel
			htmlFor={id}
			className="hover:border-primary ring-primary/20 border-input-border dark:has-data-checked:bg-primary/5 w-full cursor-pointer rounded-xl border p-2 transition-colors hover:ring-3"
		>
			<Field orientation="horizontal">
				<FieldContent>
					<FieldTitle>{title}</FieldTitle>
					<FieldDescription className="text-foreground/60 text-xs">{description}</FieldDescription>
				</FieldContent>
				<RadioGroupItem id={id} {...props} />
			</Field>
		</FieldLabel>
	);
}

export { RadioGroup, RadioGroupItem, RadioCardGroup, RadioCardGroupItem };
