// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox";
import { SettingsRow, SettingsSection } from "@/components/settings/section";
import { Theme, useTheme } from "@/context/theme";
import { organisationFormOptions, withOrganisationForm } from "./form";

export const GeneralCard = withOrganisationForm({
	...organisationFormOptions,
	render: function Render({ form }) {
		const { t } = useTranslation();
		const { themes } = useTheme();
		const themeArray = useMemo(() => (themes ? [...themes.core, ...themes.custom] : []), [themes]);
		const [themeSearch, setThemeSearch] = useState("");

		return (
			<Card className="w-full">
				<CardHeader>
					<CardTitle className="text-xl">{t("settings:organisation.general-card")}</CardTitle>
				</CardHeader>
				<CardContent>
					<SettingsSection>
						<form.Field
							name="name"
							children={(field) => {
								const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
								return (
									<SettingsRow title={t("settings:organisation.name.title")} subtitle={t("settings:organisation.name.subtitle")}>
										<Field data-invalid={isInvalid} className="max-w-80">
											<Input
												id={field.name}
												name={field.name}
												value={field.state.value}
												onBlur={field.handleBlur}
												onChange={(e) => field.handleChange(e.target.value)}
												aria-invalid={isInvalid}
												placeholder={t("settings:organisation.name.placeholder")}
												autoComplete="off"
											/>
											{isInvalid && <FieldError errors={field.state.meta.errors} />}
										</Field>
									</SettingsRow>
								);
							}}
						/>

						<form.Field
							name="default_theme"
							children={(field) => {
								const selectedTheme = themeArray.find((theme) => theme.theme_id === field.state.value) ?? null;
								return (
									<SettingsRow title={t("settings:organisation.default-theme.title")} subtitle={t("settings:organisation.default-theme.subtitle")}>
										<Combobox
											items={themeArray}
											value={selectedTheme}
											inputValue={themeSearch}
											itemToStringLabel={(theme: Theme) => theme.theme_name}
											isItemEqualToValue={(theme, value) => theme.theme_id === value.theme_id}
											onOpenChange={() => setThemeSearch("")}
											onValueChange={(theme) => {
												if (theme) field.handleChange(theme.theme_id);
											}}
											onInputValueChange={(value) => setThemeSearch(value)}
										>
											<ComboboxTrigger className="w-56">
												<span className="truncate">{selectedTheme ? selectedTheme.theme_name : t("settings:appearance.theme.select.placeholder")}</span>
											</ComboboxTrigger>

											<ComboboxContent className="p-0" align="start">
												<ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />
												<ComboboxEmpty>{t("settings:appearance.theme.select.empty")}</ComboboxEmpty>
												<ComboboxList>
													{(theme: Theme) => (
														<ComboboxItem key={theme.theme_id} value={theme}>
															{theme.theme_name}
														</ComboboxItem>
													)}
												</ComboboxList>
											</ComboboxContent>
										</Combobox>
									</SettingsRow>
								);
							}}
						/>
					</SettingsSection>
				</CardContent>
			</Card>
		);
	}
});
