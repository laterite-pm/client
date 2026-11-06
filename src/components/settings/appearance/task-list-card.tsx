// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { FieldLabel } from "@/components/ui/field";
import { RadioCardGroup, RadioGroupItem } from "@/components/ui/radio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "react-i18next";
import { Fragment } from "react";
import { Switch } from "@/components/ui/switch";
import { SettingsRow, SettingsSection } from "@/components/settings/section";
import { cn } from "@/lib/common/utils";
import { TaskListDisplayStyle } from "@/components/tasks/task-list";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { meQueryOptions } from "@/lib/common/permission";
import { useUpdateUserSettings } from "@/lib/common/user-settings";

export const TaskListCard: React.FC = () => {
	const { t } = useTranslation();
	const auth = useAuth();
	const { data: me } = useQuery(meQueryOptions(auth));
	const updateSettings = useUpdateUserSettings();

	const previewSectionTitle = (
		<>
			<div className="bg-primary h-1.5 w-0.5 rounded-full" />
			<div className="bg-foreground/60 h-0.5 w-8 rounded-full" />
		</>
	);

	const previewTaskCells = (
		<>
			<div className="flex w-2/5 items-center border-r px-1.5">
				<div className="bg-foreground-muted/50 h-0.5 w-3/4 rounded-full" />
			</div>
			<div className="flex flex-1 items-center border-r px-1.5">
				<div className="bg-foreground-muted/30 h-0.5 w-1/2 rounded-full" />
			</div>
			<div className="flex flex-1 items-center px-1.5">
				<div className="bg-primary/30 h-1.5 w-2/3 rounded-xs" />
			</div>
		</>
	);

	return (
		<Card className="w-full">
			<CardHeader>
				<CardTitle className="text-xl">{t("settings:appearance.task-list-card.title")}</CardTitle>
			</CardHeader>

			<CardContent className="space-y-3">
				<SettingsSection>
					<SettingsRow title={t("settings:appearance.task-list-view.title")} subtitle={t("settings:appearance.task-list-view.subtitle")} orientation="vertical">
						<RadioCardGroup
							value={me?.settings["task-list-display-style"] ?? "sheet"}
							onValueChange={(style: string) => updateSettings({ "task-list-display-style": style as TaskListDisplayStyle })}
							className="grid grid-cols-1 sm:grid-cols-3"
						>
							{(["sheet", "boxed", "open"] satisfies TaskListDisplayStyle[]).map((style) => (
								<FieldLabel key={style} htmlFor={`task-list-view-${style}`} className="w-full cursor-pointer rounded-xl border">
									<div className="w-full space-y-3 overflow-hidden p-4">
										<div className="bg-background h-28 overflow-hidden rounded-md border">
											<div className="bg-background-surface h-3 border-b" />

											{style === "sheet" &&
												[0, 1].map((section) => (
													<Fragment key={section}>
														<div className="bg-background-surface flex h-3.5 items-center gap-1 border-b px-1.5">{previewSectionTitle}</div>
														{[0, 1, 2].map((task) => (
															<div key={task} className="flex h-4 border-b">
																<div className="bg-background-surface flex w-4 items-center justify-center border-r">
																	<div className="border-input-border size-1.5 rounded-xs border" />
																</div>
																{previewTaskCells}
															</div>
														))}
													</Fragment>
												))}

											{style === "boxed" &&
												[0, 1].map((section) => (
													<div key={section} className="mx-2 mt-2 overflow-hidden rounded border">
														<div className="bg-background-surface flex h-3.5 items-center gap-1 px-1.5">{previewSectionTitle}</div>
														{[0, 1].map((task) => (
															<div key={task} className="flex h-4 border-t">
																{previewTaskCells}
															</div>
														))}
													</div>
												))}

											{style === "open" &&
												[0, 1].map((section) => (
													<div key={section} className="mt-2">
														<div className="flex h-3.5 items-center gap-1 px-2">{previewSectionTitle}</div>
														{[0, 1].map((task) => (
															<div key={task} className="ml-2 flex h-4 border-t last:border-b">
																{previewTaskCells}
															</div>
														))}
													</div>
												))}
										</div>

										<div className="flex items-center justify-between">
											<span className="font-medium">{t(`settings:appearance.task-list-view.${style}`)}</span>
											<RadioGroupItem value={style} id={`task-list-view-${style}`} />
										</div>
									</div>
								</FieldLabel>
							))}
						</RadioCardGroup>
					</SettingsRow>

					<SettingsRow title={t("settings:appearance.task-list-density.title")} subtitle={t("settings:appearance.task-list-density.subtitle")} orientation="vertical">
						<RadioCardGroup
							value={(me?.settings["task-list-compact"] ?? true) ? "compact" : "detailed"}
							onValueChange={(density: string) => updateSettings({ "task-list-compact": density === "compact" })}
							className="grid grid-cols-1 sm:grid-cols-3"
						>
							{(["compact", "detailed"] as const).map((density) => (
								<FieldLabel key={density} htmlFor={`task-list-density-${density}`} className="w-full cursor-pointer rounded-xl border">
									<div className="w-full space-y-3 overflow-hidden p-4">
										<div className="bg-background h-28 overflow-hidden rounded-md border">
											<div className="bg-background-surface h-3 border-b" />

											{[0, 1, 2, 3, 4, 5].map((task) => (
												<div key={task} className={cn("flex border-b", density === "compact" ? "h-4" : "h-7")}>
													<div className="flex w-2/5 flex-col justify-center gap-1 border-r px-1.5">
														<div className="bg-foreground-muted/50 h-0.5 w-3/4 rounded-full" />
														{density === "detailed" && <div className="bg-foreground-muted/25 h-0.5 w-full rounded-full" />}
													</div>
													<div className="flex flex-1 items-center border-r px-1.5">
														<div className="bg-foreground-muted/30 h-0.5 w-1/2 rounded-full" />
													</div>
													<div className="flex flex-1 items-center px-1.5">
														<div className="bg-primary/30 h-1.5 w-2/3 rounded-xs" />
													</div>
												</div>
											))}
										</div>

										<div className="flex items-center justify-between">
											<span className="font-medium">{t(`settings:appearance.task-list-density.${density}`)}</span>
											<RadioGroupItem value={density} id={`task-list-density-${density}`} />
										</div>
									</div>
								</FieldLabel>
							))}
						</RadioCardGroup>
					</SettingsRow>

					<SettingsRow title={t("settings:appearance.task-list-checkboxes.title")} subtitle={t("settings:appearance.task-list-checkboxes.subtitle")}>
						<Switch
							checked={me?.settings["task-list-show-checkboxes"] ?? false}
							onCheckedChange={(checkboxes) => updateSettings({ "task-list-show-checkboxes": checkboxes })}
						/>
					</SettingsRow>
				</SettingsSection>
			</CardContent>
		</Card>
	);
};
