// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { useMemo } from "react";
import { cn, iconExists } from "@/lib/common/utils";
import { useCustomColorStyle } from "@/lib/common/color";

interface ProjectIconProps {
	/**
	 * Custom color for the icon background. If provided, will override default styling.
	 * Should be a valid CSS color value (hex, rgb, hsl, etc.)
	 */
	color?: string;

	/**
	 * Name of the Lucide icon to display. If the icon doesn't exist,
	 * falls back to "square-dashed-kanban"
	 * @default "square-dashed-kanban"
	 */
	icon?: IconName;

	/**
	 * Size variant of the icon
	 * @default "normal"
	 */
	size?: "normal" | "small";
	className?: string;
}

/**
 * A customizable project icon component that displays Lucide icons with
 * configurable colors and sizes. Provides fallback behavior for invalid icons.
 *
 * @param props - The component props
 * @returns A rendered icon component with background container
 *
 * @example
 * ```tsx
 * // Basic usage with default icon and size
 * <ProjectIcon />
 *
 * // With custom color and icon
 * <ProjectIcon color="#3b82f6" icon="folder" />
 *
 * // Small size variant
 * <ProjectIcon size="small" icon="star" color="#f59e0b" />
 * ```
 */
const ProjectIcon: React.FC<ProjectIconProps> = ({ color, icon = "square-dashed-kanban", size = "normal", className }) => {
	const style = useCustomColorStyle(color);

	// Check if Lucide icon exists and provide fallback
	const checked_icon = useMemo(() => {
		if (iconExists(icon)) return icon;
		else return "square-dashed-kanban";
	}, [icon]);

	// Get appropriate style classes based on size
	const widthHeight = useMemo(() => {
		if (size === "small") return "w-5 h-5 rounded-md";
		return "w-10 h-10 rounded-lg";
	}, [size]);

	return (
		<div style={style} className={cn("bg-active-background-muted flex items-center justify-center", widthHeight, className)}>
			<DynamicIcon className={cn(style ? "text-inherit" : "text-foreground-muted")} name={checked_icon} size={size === "small" ? 14 : 22} />
		</div>
	);
};

export default ProjectIcon;
