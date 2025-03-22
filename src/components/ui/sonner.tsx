// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Toaster as Sonner, ToasterProps } from "sonner";

const Toaster = ({ ...props }: ToasterProps) => {
	return (
		<Sonner
			className="toaster group"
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
