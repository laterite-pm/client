// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { cn } from "@/lib/common/utils";

interface SettingsSectionProps {
	children: React.ReactNode;
}

export const SettingsSection: React.FC<SettingsSectionProps> = ({ children }) => {
	return <div className="flex flex-col gap-10">{children}</div>;
};

interface SettingsRowProps {
	children: React.ReactNode;
	title: string;
	subtitle?: string;
	orientation?: "horizontal" | "vertical";
}
export const SettingsRow: React.FC<SettingsRowProps> = ({ children, title, subtitle, orientation = "horizontal" }) => {
	return (
		<div className={cn("relative flex gap-4 not-last:border-b not-last:pb-10 last:pb-4", orientation === "horizontal" ? "items-center justify-between" : "flex-col")}>
			<div className="mb-auto flex flex-col justify-start">
				<p className="text-lg font-bold">{title}</p>
				{subtitle && <p className="text-muted grow">{subtitle}</p>}
			</div>
			{children}
		</div>
	);
};
