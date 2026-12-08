// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import type { ThemeDefinition } from "./theme";

// Copy of the server's default theme (crates/core/src/resources/themes/default.json), in the shape
// GET /config/themes/default responds with. Shown when the server cannot be reached.
const fallbackTheme = {
	default: {
		light: "light",
		dark: "dark"
	},
	dark: {
		config: {
			themeType: "dark"
		},
		definition: `
			--shadow: hsl(222 16% 5%);
			--theme-0: hsl(222 16% 5%);
			--theme-50: hsl(222 15.5% 6.5%);
			--theme-100: hsl(222 16% 8%);
			--theme-200: hsl(222 16% 10%);
			--theme-300: hsl(222 16% 12%);
			--theme-400: hsl(222 15% 14%);
			--theme-500: hsl(222 14% 15%);
			--theme-600: hsl(220 12% 28%);
			--theme-700: hsl(220 12% 55%);
			--theme-800: hsl(220 15% 70%);
			--theme-900: hsl(220 15% 80%);
			--theme-1000: hsl(220 30% 95%);
			--primary-100: hsl(36 80% 18%);
			--primary-500: hsl(36 95% 58%);
			--primary-700: hsl(36 93% 75%);
			--primary-1000: hsl(30 60% 8%);
			--success-100: hsl(142 45% 16%);
			--success-500: hsl(142 70% 45%);
			--success-700: hsl(142 45% 70%);
			--success-1000: hsl(142 60% 6%);
			--warning-100: hsl(45 65% 20%);
			--warning-500: hsl(45 90% 70%);
			--warning-700: hsl(45 52% 84%);
			--warning-1000: hsl(45 60% 8%);
			--danger-100: hsl(343 50% 18%);
			--danger-500: hsl(343 75% 60%);
			--danger-700: hsl(343 45% 80%);
			--danger-1000: hsl(343 60% 6%);
			--info-100: hsl(198 65% 20%);
			--info-500: hsl(198 93% 70%);
			--info-700: hsl(198 54% 84%);
			--info-1000: hsl(198 60% 8%);
			--notice-100: hsl(268 50% 20%);
			--notice-500: hsl(268 77% 68%);
			--notice-700: hsl(268 46% 84%);
			--notice-1000: hsl(268 60% 7%);
		`
	},
	light: {
		config: {
			themeType: "light"
		},
		definition: `
			--shadow: hsl(220 20% 95%);
			--theme-0: hsl(220 33% 99%);
			--theme-50: hsl(220 26.5% 98.5%);
			--theme-100: hsl(220 33% 98%);
			--theme-200: hsl(220 20% 95%);
			--theme-300: hsl(220 20% 93%);
			--theme-400: hsl(220 16% 90%);
			--theme-500: hsl(220 15% 85%);
			--theme-600: hsl(220 12% 75%);
			--theme-700: hsl(220 10% 44%);
			--theme-800: hsl(220 10% 35%);
			--theme-900: hsl(220 15% 25%);
			--theme-1000: hsl(220 20% 15%);
			--primary-100: hsl(36 95% 96%);
			--primary-500: hsl(36 94% 56%);
			--primary-700: hsl(32 95% 30%);
			--primary-1000: hsl(36 95% 10%);
			--success-100: hsl(142 75% 96%);
			--success-500: hsl(142 64% 28%);
			--success-700: hsl(142 72% 22%);
			--success-1000: hsl(142 85% 8%);
			--warning-100: hsl(45 95% 96%);
			--warning-500: hsl(43 95% 50%);
			--warning-700: hsl(42 95% 26%);
			--warning-1000: hsl(45 95% 10%);
			--danger-100: hsl(343 90% 96%);
			--danger-500: hsl(343 80% 44%);
			--danger-700: hsl(343 89% 32%);
			--danger-1000: hsl(343 95% 10%);
			--info-100: hsl(198 95% 96%);
			--info-500: hsl(200 92% 33%);
			--info-700: hsl(198 93% 27%);
			--info-1000: hsl(198 93% 10%);
			--notice-100: hsl(268 85% 96%);
			--notice-500: hsl(268 62% 53%);
			--notice-700: hsl(268 84% 40%);
			--notice-1000: hsl(268 90% 12%);
		`
	}
// An object literal with `default` next to the variants does not match the index signature of ThemeDefinition.
} as unknown as ThemeDefinition;

export default fallbackTheme;
