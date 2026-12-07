// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

// Example build tool configuration (syntax will differ based on your setup)
require("tailwindcss")({
	// Options passed to the Tailwind compiler/processor
	theme: {
		extend: {
			fontSize: {
				// Default Tailwind sizes
				// 'xs': '0.75rem', // 12px
				// 'sm': '0.875rem', // 14px
				// ... other sizes
				"2xs": ["0.625rem", { lineHeight: "0.75rem" }] // Your new smaller size
			}
		}
	}
});
