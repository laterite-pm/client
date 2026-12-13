// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { forwardRef, isValidElement, useEffect, useState } from "react";
import { Input } from "./input";
import { Ban, Check, Settings2 } from "lucide-react";
import { HexColorPicker } from "react-colorful";
import { cn } from "@/lib/common/utils";
import type { ButtonProps } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getRelativeLuminance } from "@/lib/common/color";

interface ColorPickerProps {
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	/** Adds a first swatch that stands for no color at all, reported as an empty string. */
	none?: boolean;
}

const colors = [
	"#EF4444", // Red
	"#EC4899", // Pink
	"#8B5CF6", // Violet
	"#6366F1", // Indigo
	"#3B82F6", // Blue
	"#10B981", // Emerald
	"#F59E0B" // Amber
];

export function ColorPicker({ value, defaultValue = colors[0], onChange, none = false }: ColorPickerProps) {
	const isControlled = typeof value === "string";
	const currentValue = isControlled ? value : defaultValue;
	const [customColor, setCustomColor] = useState(currentValue || "#ffffff");

	const handleColorChange = (color: string) => {
		setCustomColor(color);
		onChange?.(color);
	};

	return (
		<div className="flex items-center justify-between gap-3">
			<div className="flex items-center gap-2">
				{none && (
					<button
						type="button"
						className={cn(
							"text-foreground-muted relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-full",
							currentValue === "" && "outline-2 outline-offset-2"
						)}
						style={{ outlineColor: "var(--color-foreground-muted)" }}
						onClick={() => onChange?.("")}
					>
						<Ban className="h-5 w-5" />
					</button>
				)}
				{colors.map((color) => (
					<button
						key={color}
						type="button"
						className={cn(
							"relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-full",
							currentValue === color ? "outline-2 outline-offset-2" : null
						)}
						style={{ backgroundColor: color, outlineColor: color }}
						onClick={() => onChange?.(color)}
					>
						{currentValue === color && <Check className="h-3 w-3 text-white" />}
					</button>
				))}
				<ColorPickerDropdown value={value} defaultValue={defaultValue} onChange={handleColorChange}>
					<button
						type="button"
						className={cn(
							"relative ms-2 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full",
							currentValue === customColor ? "outline-2 outline-offset-2" : null
						)}
						style={{ backgroundColor: customColor, outlineColor: customColor }}
						onClick={() => onChange?.(customColor)}
					>
						<Settings2 className="h-3 w-3" color={getRelativeLuminance(customColor) > 0.5 ? "#000000" : "#ffffff"} />
					</button>
				</ColorPickerDropdown>
			</div>
		</div>
	);
}

interface ColorPickerDropdownProps {
	children: React.ReactNode;
	value?: string;
	defaultValue?: string;
	onChange?: (value: string) => void;
	onBlur?: () => void;
}

export const ColorPickerDropdown = forwardRef<HTMLInputElement, Omit<ButtonProps, "value" | "onChange" | "onBlur"> & ColorPickerDropdownProps>(
	({ children, disabled, value, defaultValue = "#fff", onChange, onBlur }, ref) => {
		const [open, setOpen] = useState(false);
		const isControlled = typeof value === "string";
		// Without a color the picker starts from its default instead of an empty one
		const [localValue, setLocalValue] = useState(isControlled && value ? value : defaultValue);

		useEffect(() => {
			if (isControlled && value) {
				setLocalValue(value);
			}
		}, [value, isControlled]);

		const handleColorChange = (newColor: string) => {
			setLocalValue(newColor);
			onChange?.(newColor);
		};

		return (
			<Popover onOpenChange={setOpen} open={open}>
				{isValidElement(children) ? (
					<PopoverTrigger render={children} disabled={disabled} onBlur={onBlur} />
				) : (
					<PopoverTrigger disabled={disabled} onBlur={onBlur}>
						{children}
					</PopoverTrigger>
				)}
				<PopoverContent className="w-full">
					<HexColorPicker color={localValue} onChange={handleColorChange} />
					<Input maxLength={7} onChange={(e) => handleColorChange(e?.currentTarget?.value)} className="mt-4" ref={ref} value={localValue} />
				</PopoverContent>
			</Popover>
		);
	}
);
ColorPicker.displayName = "ColorPicker";
