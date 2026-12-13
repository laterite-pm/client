// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useTheme } from "@/context/theme";
import { CSSProperties, useMemo } from "react";

/**
 * Convert a HEX color to RGB
 * @param color - The input color in hex format (e.g., "#ff0000", "ff0000" or "#f00")
 * @returns The color in RGB format as array [r, g, b], with NaN components when the input is not a hex color
 */
export function hexToRGB(color: string) {
	color = color.replace(/^#/, "");
	if (color.length === 3 || color.length === 4) {
		color = color
			.split("")
			.map((character) => character + character)
			.join("");
	}
	const r = parseInt(color.slice(0, 2), 16);
	const g = parseInt(color.slice(2, 4), 16);
	const b = parseInt(color.slice(4, 6), 16);
	return [r, g, b];
}

/**
 * Convert RGB color values to Hex format
 * @param r - Red component (0-255)
 * @param g - Green component (0-255)
 * @param b - Blue component (0-255)
 * @returns The color in Hex format (e.g., "#ff0000" for red)
 */
export function RGBToHex(r: number, g: number, b: number) {
	return (
		"#" +
		[r, g, b]
			.map((x) => {
				const hex = x.toString(16);
				return hex.length === 1 ? "0" + hex : hex;
			})
			.join("")
	);
}

/**
 * Lighten a color by mixing it with white
 * @param color - The input color in hex format
 * @param [amount=0.8] - The amount to lighten (0-1, where 0.8 means 80% white mixed in)
 * @returns The lightened color in hex format
 */
export function lightenColor(color: string, amount = 0.8) {
	const [r, g, b] = hexToRGB(color);

	// Lighten by mixing with white
	const lightenedR = Math.round(r + (255 - r) * amount);
	const lightenedG = Math.round(g + (255 - g) * amount);
	const lightenedB = Math.round(b + (255 - b) * amount);

	return RGBToHex(lightenedR, lightenedG, lightenedB);
}

/**
 * Darken a color by mixing it with black
 * @param color - The input color in hex format
 * @param [amount=0.8] - The amount to darken (0-1, where 0.8 means 80% black mixed in)
 * @returns The darkened color in hex format
 */
export function darkenColor(color: string, amount = 0.8) {
	const [r, g, b] = hexToRGB(color);

	const darkenedR = Math.round(r + (0 - r) * amount);
	const darkenedG = Math.round(g + (0 - g) * amount);
	const darkenedB = Math.round(b + (0 - b) * amount);

	return RGBToHex(darkenedR, darkenedG, darkenedB);
}

/**
 * Calculates the relative luminance of a color according to the WCAG 2.0 formula
 * Returns a value between 0 (completely dark/black) and 1 (completely bright/white)
 * @param color A CSS color string (hex, rgb, rgba, etc.)
 * @returns A number between 0 and 1 representing the color's luminance
 */
export function getRelativeLuminance(color: string): number {
	try {
		let r, g, b;

		if (color.startsWith("#")) {
			[r, g, b] = hexToRGB(color).map((component) => component / 255);
			if (isNaN(r) || isNaN(g) || isNaN(b)) {
				throw new Error("Invalid hex color format");
			}
		} else if (color.startsWith("rgb")) {
			const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
			if (match) {
				r = parseInt(match[1], 10) / 255;
				g = parseInt(match[2], 10) / 255;
				b = parseInt(match[3], 10) / 255;
			} else {
				throw new Error("Invalid RGB(A) color format");
			}
		} else if (color.toLowerCase() === "black") {
			return 0;
		} else if (color.toLowerCase() === "white") {
			return 1;
		} else {
			throw new Error("Unsupported color format");
		}

		// Calculate luminance using the sRGB formula from WCAG 2.0
		const linearize = (v: number) => {
			return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
		};

		const linearR = linearize(r);
		const linearG = linearize(g);
		const linearB = linearize(b);

		return 0.2126 * linearR + 0.7152 * linearG + 0.0722 * linearB;
	} catch (error) {
		console.warn(`Could not parse color: ${color}`, error);
		return 0.5;
	}
}

/**
 * Change the opacity of a color
 * @param color - The input color in hex or rgb format (e.g., "#ff0000" or "rgb(255, 0, 0)")
 * @param opacity - The opacity value (0-1, where 0 is fully transparent and 1 is fully opaque)
 * @returns The color with the specified opacity in rgba format
 */
export function changeOpacity(color: string, opacity: number): string {
	opacity = Math.max(0, Math.min(1, opacity));

	if (color.startsWith("#")) {
		const [r, g, b] = hexToRGB(color);
		return `rgba(${r}, ${g}, ${b}, ${opacity})`;
	} else if (color.startsWith("rgb")) {
		const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
		if (match) {
			const r = match[1];
			const g = match[2];
			const b = match[3];
			return `rgba(${r}, ${g}, ${b}, ${opacity})`;
		}
	}

	throw new Error("Unsupported color format");
}

/**
 * Generate a style object based on the current theme for custom HEX colors
 *
 * @param color - The base color in hex format (e.g., "#7a3de5" or "#73e")
 * @param options - `solidBackground` fills the background in dark mode instead of tinting what is behind it
 * @returns A CSS style object with border, background and text colors
 *          - For light theme: Lightened background, text darkened until it is readable on it
 *          - For dark theme: Translucent dark background, text lightened until it is readable on it
 *          - Returns empty object if no valid hex color is provided
 *
 * @example
 * const projectColor = useCustomColorStyle("#7a3de5"); // Custom purple
 * return <div style={projectColor}>Brand element</div>;
 */
export function useCustomColorStyle(color: string | undefined, options: { solidBackground?: boolean } = {}) {
	const { themeType } = useTheme();

	const style: CSSProperties = useMemo(() => {
		if (!color || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) return {};

		if (themeType === "light") {
			const background = lightenColor(color, 0.8);
			const backgroundLuminance = getRelativeLuminance(background);

			// Darken the text until it reaches a 3:1 contrast ratio on the background.
			let darkenSteps = 2;
			let text = darkenColor(color, 0.1);
			while (darkenSteps < 20 && (backgroundLuminance + 0.05) / (getRelativeLuminance(text) + 0.05) < 3) {
				darkenSteps++;
				text = darkenColor(color, darkenSteps / 20);
			}

			return {
				// A lightened border disappears next to the background for colors that are already light.
				borderColor: getRelativeLuminance(color) > 0.5 ? darkenColor(color, 0.3) : lightenColor(color, 0.6),
				backgroundColor: background,
				color: text
			};
		}
		if (themeType === "dark") {
			// Lighten the text until it is readable on a dark surface. Border and background are
			// derived from it so dark colors do not disappear into the surface either.
			let lightenSteps = 0;
			let text = color;
			while (lightenSteps < 10 && getRelativeLuminance(text) < 0.3) {
				lightenSteps++;
				text = lightenColor(color, lightenSteps / 10);
			}

			return {
				borderColor: darkenColor(text, 0.6),
				backgroundColor: options.solidBackground ? darkenColor(text, 0.6) : changeOpacity(darkenColor(text, 0.6), 0.2),
				color: text
			};
		}
		return {};
	}, [color, themeType, options.solidBackground]);

	return style;
}
