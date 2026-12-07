// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { Upload, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SettingsRow, SettingsSection } from "@/components/settings/section";
import { organisationFormOptions, withOrganisationForm } from "./form";

export const LoginCard = withOrganisationForm({
	...organisationFormOptions,
	render: function Render({ form }) {
		const { t } = useTranslation();
		const authPhotosInputRef = useRef<HTMLInputElement>(null);

		return (
			<Card className="w-full">
				<CardHeader>
					<CardTitle className="text-xl">{t("settings:organisation.login-card")}</CardTitle>
				</CardHeader>

				<CardContent>
					<SettingsSection>
						<form.Field
							name="auth_photos"
							children={(field) => (
								<SettingsRow title={t("settings:organisation.auth-photos.title")} subtitle={t("settings:organisation.auth-photos.subtitle")} orientation="vertical">
									<div className="flex flex-wrap gap-3">
										{field.state.value.map((photo) => (
											<div key={photo.url} className="bg-background-surface relative h-32 w-24 overflow-hidden rounded-lg border">
												<img src={photo.url} alt="" className="size-full object-cover" />

												<Button
													type="button"
													variant="destructive"
													size="icon"
													className="absolute top-1 right-1 size-6"
													aria-label={t("settings:organisation.auth-photos.remove")}
													onClick={() => {
														if (photo.blob) URL.revokeObjectURL(photo.url);
														field.handleChange(field.state.value.filter((other) => other !== photo));
													}}
												>
													<X />
												</Button>
											</div>
										))}
									</div>

									<input
										ref={authPhotosInputRef}
										type="file"
										accept="image/*"
										multiple
										className="hidden"
										onChange={(e) => {
											const photos = [...(e.target.files ?? [])].map((file) => ({ url: URL.createObjectURL(file), blob: file }));
											e.target.value = "";
											field.handleChange([...field.state.value, ...photos]);
										}}
									/>
									<Button type="button" variant="outline" className="self-start" onClick={() => authPhotosInputRef.current?.click()}>
										<Upload />
										{t("settings:organisation.auth-photos.upload")}
									</Button>
								</SettingsRow>
							)}
						/>
					</SettingsSection>
				</CardContent>
			</Card>
		);
	}
});
