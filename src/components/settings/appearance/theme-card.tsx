// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { FieldLabel } from "@/components/ui/field";
import { RadioCardGroup, RadioGroupItem } from "@/components/ui/radio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "react-i18next";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { Theme, useTheme } from "@/context/theme";
import { useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { SettingsRow, SettingsSection } from "@/components/settings/section";
import { cn } from "@/lib/common/utils";

export const ThemeCard: React.FC = () => {
	const { t } = useTranslation();
	const { themes, activeThemeDefinition, selectedThemeVariant, selectThemeVariant, setActiveTheme, activeTheme, themeType, darkSidebarAndTopbar, setDarkSidebarAndTopbar } =
		useTheme();
	const themeArray = useMemo(() => {
		if (!themes) return [];

		return [...themes.core, ...themes.custom];
	}, [themes]);
	const [themeSearch, setThemeSearch] = useState("");
	const selectedTheme = themeArray.find((theme) => theme.theme_id === activeTheme) ?? null;

	return (
		<Card className="light w-full">
			<CardHeader>
				<CardTitle className="text-xl">{t("settings:appearance.theme-card.title")}</CardTitle>
			</CardHeader>

			<CardContent className="space-y-3">
				<SettingsSection>
					<SettingsRow title={t("settings:appearance.theme-variant.title")} subtitle={t("settings:appearance.theme-variant.subtitle")} orientation="vertical">
						<RadioCardGroup onValueChange={(v: string) => selectThemeVariant(v)} value={selectedThemeVariant} className="grid grid-cols-1 sm:grid-cols-2">
							{activeThemeDefinition && (
								<FieldLabel htmlFor="theme-system" className="w-full cursor-pointer rounded-xl border">
									<div className="w-full space-y-3 overflow-hidden p-4 transition-colors">
										<div className="flex overflow-hidden rounded-md border">
											<div className={`themevariant-${activeThemeDefinition.default.light} bg-background flex-1 space-y-2 border-r p-3`}>
												<div className="bg-primary-muted h-4 w-1/2 rounded" />
												<div className="bg-background-surface h-2 w-full rounded" />
												<div className="bg-background-surface h-2 w-4/5 rounded" />
												<div className="bg-background-surface mt-2 h-16 rounded" />
												<div className="bg-background-surface h-2 w-2/3 rounded" />
											</div>
											<div className={`themevariant-${activeThemeDefinition.default.dark} bg-background flex-1 space-y-2 p-3`}>
												<div className="bg-primary-muted h-4 w-1/2 rounded" />
												<div className="bg-background-surface h-2 w-full rounded" />
												<div className="bg-background-surface h-2 w-4/5 rounded" />
												<div className="bg-background-surface mt-2 h-16 rounded" />
												<div className="bg-background-surface h-2 w-2/3 rounded" />
											</div>
										</div>

										<div className="flex items-center justify-between">
											<span className="font-medium">{t("settings:appearance.theme-variant.system")}</span>
											<RadioGroupItem value="system" id="theme-system" />
										</div>
									</div>
								</FieldLabel>
							)}

							{activeThemeDefinition &&
								Object.keys(activeThemeDefinition).map(
									(activeTheme) =>
										activeTheme !== "default" && (
											<FieldLabel
												key={activeTheme}
												htmlFor={`theme-${activeTheme}`}
												className={`over:border-primary w-full cursor-pointer rounded-xl border`}
											>
												<style>{`.themevariant-${activeTheme} {${activeThemeDefinition[activeTheme].definition}}`}</style>
												<div className="w-full space-y-3 overflow-hidden p-4 transition-colors">
													<div className={`themevariant-${activeTheme} bg-background rounded-md border`}>
														<div className="flex h-full">
															<div className="bg--background w-1/4 space-y-2 border-r p-2">
																<div className="bg-primary/20 h-3 rounded" />
																<div className="bg-background h-2 w-4/5 rounded" />
																<div className="bg-background h-2 w-3/4 rounded" />
																<div className="bg-background h-2 w-5/6 rounded" />
															</div>
															<div className="flex-1 space-y-2 p-3">
																<div className="bg-primary-muted h-4 w-1/2 rounded" />
																<div className="bg-background-surface h-2 w-full rounded" />
																<div className="bg-background-surface h-2 w-4/5 rounded" />
																<div className="bg-background-surface mt-2 h-16 rounded" />
																<div className="bg-background-surface h-2 w-2/3 rounded" />
															</div>
														</div>
													</div>

													<div className="flex items-center justify-between">
														<span className="font-medium capitalize">{activeTheme}</span>
														<RadioGroupItem value={activeTheme} id={`theme-${activeTheme}`} />
													</div>
												</div>
											</FieldLabel>
										)
								)}
						</RadioCardGroup>
					</SettingsRow>

					<SettingsRow title={t("settings:appearance.theme.title")} subtitle={t("settings:appearance.theme.subtitle")}>
						<Combobox
							items={themeArray}
							value={selectedTheme}
							inputValue={themeSearch}
							itemToStringLabel={(theme: Theme) => theme.theme_name}
							isItemEqualToValue={(theme, value) => theme.theme_id === value.theme_id}
							onOpenChange={() => setThemeSearch("")}
							onValueChange={(theme) => {
								if (!theme) {
									return;
								}

								setActiveTheme?.(theme.theme_id);
							}}
							onInputValueChange={(value) => setThemeSearch(value)}
						>
							<ComboboxTrigger className="w-56">
								<span className={cn("truncate", !selectedTheme && "text-muted-foreground")}>
									{selectedTheme ? selectedTheme.theme_name : t("settings:appearance.theme.select.placeholder")}
								</span>
							</ComboboxTrigger>

							<ComboboxContent className="p-0" align="start">
								<ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />
								<ComboboxEmpty>{t("settings:appearance.theme.select.empty")}</ComboboxEmpty>
								<ComboboxList>
									{(theme: Theme) => (
										<ComboboxItem key={theme.theme_id} value={theme} className="gap-3 py-1.5">
											<style>{`.themevariant-preview-${theme.theme_id} {${(themeType === "dark" ? theme.theme_preview_dark : theme.theme_preview_light) ?? ""}}`}</style>
											<div className={`themevariant-preview-${theme.theme_id} bg-background flex h-11 w-16 shrink-0 overflow-hidden rounded-md border`}>
												<div className="bg-background-surface flex w-1/4 flex-col gap-1 border-r p-1">
													<div className="bg-background-overlay h-1 rounded-xs" />
													<div className="bg-foreground-muted/40 h-0.5 w-3/4 rounded-full" />
													<div className="bg-foreground-muted/40 h-0.5 w-full rounded-full" />
													<div className="bg-foreground-muted/40 h-0.5 w-2/3 rounded-full" />
												</div>

												<div className="flex flex-1 flex-col">
													<div className="bg-background-surface flex h-2 items-center justify-end border-b px-1">
														<div className="bg-primary h-1 w-2.5 rounded-xs" />
													</div>

													<div className="flex flex-1 flex-col gap-1 p-1">
														<div className="bg-foreground h-0.5 w-1/3 rounded-full" />
														<div className="flex flex-1 gap-1">
															<div className="bg-background-surface flex-1 rounded-xs border" />
															<div className="bg-background-surface flex-1 rounded-xs border" />
														</div>
													</div>
												</div>
											</div>
											{theme.theme_name}
										</ComboboxItem>
									)}
								</ComboboxList>
							</ComboboxContent>
						</Combobox>
					</SettingsRow>

					<SettingsRow title={t("settings:appearance.dark-chrome.title")} subtitle={t("settings:appearance.dark-chrome.subtitle")}>
						<Switch checked={darkSidebarAndTopbar} onCheckedChange={setDarkSidebarAndTopbar} />
					</SettingsRow>
				</SettingsSection>
			</CardContent>
		</Card>
	);
};
