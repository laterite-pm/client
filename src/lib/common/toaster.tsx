// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { ReactNode } from "react";
import { DynamicIcon, IconName } from "lucide-react/dynamic";
import { toast as sonnerToast, Action } from "sonner";

export type ToastColor = "primary" | "danger" | "success" | "warning" | "info" | "notice";

interface ToastProps {
	id?: string;
	className?: string;
	message: ReactNode;
	description?: ReactNode;
	icon?: IconName;
	color?: ToastColor;
	action?: Action;
}

export const toast = ({ id, className, message, description, icon, color, action }: ToastProps) => {
	sonnerToast(message, {
		id,
		className,
		description,
		action,
		// The theme is inline, so --color-* variables do not exist at runtime; the color scales do.
		icon: typeof icon !== "undefined" ? <DynamicIcon name={icon} size={16} style={{ color: `var(--${color}-500)` }} /> : undefined
	});
};
