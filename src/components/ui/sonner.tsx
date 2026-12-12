// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Toaster as Sonner, ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
	return (
		<Sonner
			className="toaster group"
			offset={{
				top: "calc(24px + env(safe-area-inset-top))",
				right: "calc(24px + env(safe-area-inset-right))",
				bottom: "calc(24px + env(safe-area-inset-bottom))",
				left: "calc(24px + env(safe-area-inset-left))"
			}}
			mobileOffset={{
				top: "calc(16px + env(safe-area-inset-top))",
				right: "calc(16px + env(safe-area-inset-right))",
				bottom: "calc(16px + env(safe-area-inset-bottom))",
				left: "calc(16px + env(safe-area-inset-left))"
			}}
			style={
				{
					"--normal-bg": "var(--color-toast)",
					"--normal-text": "var(--color-toast-foreground)",
					"--normal-border": "var(--color-toast-border)"
				} as React.CSSProperties
			}
			{...props}
		/>
	);
};

export { Toaster };
