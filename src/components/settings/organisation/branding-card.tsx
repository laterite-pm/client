// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ImageIcon, Trash2, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SettingsRow, SettingsSection } from "@/components/settings/section";
import { createCropImageUrl, ImageCropDialog } from "@/components/settings/image-crop-dialog";
import { organisationFormOptions, withOrganisationForm } from "./form";

export const BrandingCard = withOrganisationForm({
	...organisationFormOptions,
	render: function Render({ form }) {
		const { t } = useTranslation();
		const logoInputRef = useRef<HTMLInputElement>(null);
		const logoDarkInputRef = useRef<HTMLInputElement>(null);
		const faviconInputRef = useRef<HTMLInputElement>(null);
		const [cropTarget, setCropTarget] = useState<{ field: "logo" | "logo_dark" | "favicon"; title: string; image: string } | null>(null);

		return (
			<>
				<Card className="w-full">
					<CardHeader>
						<CardTitle className="text-xl">{t("settings:organisation.branding-card")}</CardTitle>
					</CardHeader>

					<CardContent>
						<SettingsSection>
							<SettingsRow title={t("settings:organisation.logo.title")} subtitle={t("settings:organisation.logo.subtitle")} orientation="vertical">
								<div className="grid gap-6 sm:grid-cols-2">
									<form.Field
										name="logo"
										children={(field) => (
											<div className="flex flex-col gap-2">
												<span className="text-muted text-sm">{t("settings:organisation.logo.light")}</span>
												<div className="bg-background-surface flex aspect-4/1 w-full max-w-80 items-center justify-center overflow-hidden rounded-lg border">
													{field.state.value ? (
														<img src={field.state.value.url} alt={t("settings:organisation.logo.title")} className="size-full object-contain" />
													) : (
														<ImageIcon className="text-foreground-muted" />
													)}
												</div>

												<div className="flex items-center gap-2">
													<input
														ref={logoInputRef}
														type="file"
														accept="image/*"
														className="hidden"
														onChange={async (e) => {
															const file = e.target.files?.[0];
															e.target.value = "";
															if (file)
																setCropTarget({
																	field: "logo",
																	title: t("settings:organisation.logo.crop-title"),
																	image: await createCropImageUrl(file)
																});
														}}
													/>
													<Button type="button" variant="outline" onClick={() => logoInputRef.current?.click()}>
														<Upload />
														{t("settings:organisation.upload")}
													</Button>

													{field.state.value && (
														<Button
															type="button"
															variant="ghost-muted"
															size="icon"
															aria-label={t("settings:organisation.remove")}
															onClick={() => {
																if (field.state.value?.blob) URL.revokeObjectURL(field.state.value.url);
																field.handleChange(null);
															}}
														>
															<Trash2 />
														</Button>
													)}
												</div>
											</div>
										)}
									/>

									<form.Field
										name="logo_dark"
										children={(field) => (
											<div className="flex flex-col gap-2">
												<span className="text-muted text-sm">{t("settings:organisation.logo.dark")}</span>
												<div className="flex aspect-4/1 w-full max-w-80 items-center justify-center overflow-hidden rounded-lg border bg-neutral-900">
													{field.state.value ? (
														<img src={field.state.value.url} alt={t("settings:organisation.logo-dark.title")} className="size-full object-contain" />
													) : (
														<ImageIcon className="text-foreground-muted" />
													)}
												</div>

												<div className="flex items-center gap-2">
													<input
														ref={logoDarkInputRef}
														type="file"
														accept="image/*"
														className="hidden"
														onChange={async (e) => {
															const file = e.target.files?.[0];
															e.target.value = "";
															if (file)
																setCropTarget({
																	field: "logo_dark",
																	title: t("settings:organisation.logo-dark.crop-title"),
																	image: await createCropImageUrl(file)
																});
														}}
													/>
													<Button type="button" variant="outline" onClick={() => logoDarkInputRef.current?.click()}>
														<Upload />
														{t("settings:organisation.upload")}
													</Button>
													{field.state.value && (
														<Button
															type="button"
															variant="ghost-muted"
															size="icon"
															aria-label={t("settings:organisation.remove")}
															onClick={() => {
																if (field.state.value?.blob) URL.revokeObjectURL(field.state.value.url);
																field.handleChange(null);
															}}
														>
															<Trash2 />
														</Button>
													)}
												</div>
											</div>
										)}
									/>
								</div>
							</SettingsRow>

							<form.Field
								name="favicon"
								children={(field) => (
									<SettingsRow title={t("settings:organisation.favicon.title")} subtitle={t("settings:organisation.favicon.subtitle")}>
										<div className="flex items-center gap-4">
											<div className="bg-background-surface flex size-10 items-center justify-center overflow-hidden rounded-md border">
												{field.state.value ? (
													<img src={field.state.value.url} alt={t("settings:organisation.favicon.title")} className="size-full object-contain" />
												) : (
													<ImageIcon className="text-foreground-muted size-4" />
												)}
											</div>

											<input
												ref={faviconInputRef}
												type="file"
												accept="image/*"
												className="hidden"
												onChange={async (e) => {
													const file = e.target.files?.[0];
													e.target.value = "";
													if (file)
														setCropTarget({
															field: "favicon",
															title: t("settings:organisation.favicon.crop-title"),
															image: await createCropImageUrl(file)
														});
												}}
											/>
											<Button type="button" variant="outline" onClick={() => faviconInputRef.current?.click()}>
												<Upload />
												{t("settings:organisation.upload")}
											</Button>
											{field.state.value && (
												<Button
													type="button"
													variant="ghost-muted"
													size="icon"
													aria-label={t("settings:organisation.remove")}
													onClick={() => {
														if (field.state.value?.blob) URL.revokeObjectURL(field.state.value.url);
														field.handleChange(null);
													}}
												>
													<Trash2 />
												</Button>
											)}
										</div>
									</SettingsRow>
								)}
							/>
						</SettingsSection>
					</CardContent>
				</Card>

				{cropTarget && (
					<ImageCropDialog
						image={cropTarget.image}
						title={cropTarget.title}
						aspect={cropTarget.field === "favicon" ? 1 : 4}
						allowZoomOut={cropTarget.field !== "favicon"}
						onCancel={() => {
							URL.revokeObjectURL(cropTarget.image);
							setCropTarget(null);
						}}
						onCrop={(cropped) => {
							const previous = form.getFieldValue(cropTarget.field);
							if (previous?.blob) URL.revokeObjectURL(previous.url);

							form.setFieldValue(cropTarget.field, { url: URL.createObjectURL(cropped), blob: cropped });
							URL.revokeObjectURL(cropTarget.image);
							setCropTarget(null);
						}}
					/>
				)}
			</>
		);
	}
});
