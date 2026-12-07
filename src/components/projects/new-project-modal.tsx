// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { HelpCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Dropzone } from "@/components/ui/dropzone";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { StatusSelect } from "@/components/ui/status-select";
import { sendServerRequest } from "@fetch";
import { useNavigate } from "@tanstack/react-router";
import { IconSelector } from "@/components/ui/icon-select";
import { useAuth } from "@auth";
import { useForm } from "@tanstack/react-form";
import { Field, FieldLabel, FieldError, FieldGroup } from "@/components/ui/field";
import { RadioCardGroup, RadioCardGroupItem } from "@/components/ui/radio";
import Editor from "@/components/editor";
import { useGlobalDialog } from "@/context/dialog";
import { useConfig } from "@/lib/common/config";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useState } from "react";

const colors = [
	"#EF4444",
	"#F43F5E",
	"#EC4899",
	"#D946EF",
	"#C026D3",
	"#A855F7",
	"#8B5CF6",
	"#7C3AED",
	"#6366F1",
	"#4F46E5",
	"#3B82F6",
	"#2563EB",
	"#0EA5E9",
	"#0284C7",
	"#06B6D4",
	"#0891B2",
	"#14B8A6",
	"#0D9488",
	"#10B981",
	"#059669",
	"#22C55E",
	"#16A34A",
	"#84CC16",
	"#65A30D",
	"#EAB308",
	"#F59E0B",
	"#F97316",
	"#EA580C"
];

const projectSchema = z.object({
	project_name: z.string().nonempty(),
	project_description: z.string().optional(),
	project_status: z.string().optional(),
	project_visibility: z.union([z.literal(1), z.literal(0)]),
	project_color: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, { message: "Color must be a valid hex code (e.g. #FFF or #FFFFFF)" }),
	project_icon: z.string().optional()
});

type ProjectFormData = z.infer<typeof projectSchema>;

const defaultValues: ProjectFormData = {
	project_name: "",
	project_description: undefined,
	project_status: undefined,
	project_visibility: 0,
	project_color: colors[Math.floor(Math.random() * colors.length)],
	project_icon: undefined
};

export function NewProjectModal() {
	const auth = useAuth();
	const navigate = useNavigate();
	const config = useConfig();
	const { t } = useTranslation("projects");
	const { newProjectModal, closeNewProjectModal } = useGlobalDialog();
	const [importName, setImportName] = useState("");
	const [importFile, setImportFile] = useState<File | null>(null);
	const [importing, setImporting] = useState(false);

	const importProject = async () => {
		if (!importFile) return;

		setImporting(true);

		let data;
		try {
			data = JSON.parse(await importFile.text());
		} catch {
			toast.error(t("new.import-invalid-file"));
			setImporting(false);
			return;
		}

		const r = await sendServerRequest(
			{
				url: "/import/projects",
				method: "POST",
				body: { name: importName, data }
			},
			auth
		);

		r.match(
			(r) => {
				if (r.status === 200) {
					toast.success(t("new.imported-toast"));
					navigate({ to: "/app/projects/$project_id", params: { project_id: r.data?.[0].project_id } });
					closeNewProjectModal();
					setImportName("");
					setImportFile(null);
				}
			},
			(err) => {
				console.error(err);
				toast.error(err.message ?? t("new.import-error-toast"));
			}
		);

		setImporting(false);
	};

	const form = useForm({
		defaultValues,
		validators: {
			onSubmit: projectSchema
		},
		onSubmit: async ({ value }) => {
			console.log(value);
			const r = await sendServerRequest(
				{
					url: "/projects/create",
					method: "POST",
					body: value
				},
				auth
			);

			r.match(
				(r) => {
					if (r.status === 200) {
						toast.success(t("new.created-toast"));
						navigate({ to: "/app/projects/$project_id", params: { project_id: r.data?.[0].project_id } });
						closeNewProjectModal();
						form.reset();
					}
				},
				(err) => {
					console.error(err);
					toast.error(err.message ?? t("new.error-toast"));
				}
			);
		}
	});

	return (
		<Dialog open={newProjectModal.open} onOpenChange={(open) => !open && closeNewProjectModal()}>
			<DialogContent className="sm:max-w-132">
				<DialogHeader>
					<DialogTitle>{t("new.title")}</DialogTitle>
					<DialogDescription>{t("new.description")}</DialogDescription>
				</DialogHeader>

				<Tabs defaultValue="create">
					<TabsList>
						<TabsTrigger value="create">{t("new.tab-create")}</TabsTrigger>
						<TabsTrigger value="import">{t("new.tab-import")}</TabsTrigger>
					</TabsList>

					<TabsContent value="create" keepMounted>
						<form
							onSubmit={(e) => {
								e.preventDefault();
								form.handleSubmit();
							}}
						>
							<FieldGroup className="py-4">
								<div className="flex gap-4">
									<form.Field
										name="project_name"
										children={(field) => {
											const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
											return (
												<Field data-invalid={isInvalid} className="w-full">
													<FieldLabel htmlFor={field.name}>{t("new.project-name")}</FieldLabel>

													<Input
														id={field.name}
														name={field.name}
														value={field.state.value}
														onBlur={field.handleBlur}
														onChange={(e) => field.handleChange(e.target.value)}
														placeholder={t("new.project-name-placeholder")}
														error={isInvalid}
													/>
													{isInvalid && <FieldError errors={field.state.meta.errors} />}
												</Field>
											);
										}}
									/>

									<form.Field
										name="project_status"
										children={(field) => {
											const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
											return (
												<Field data-invalid={isInvalid} className="flex h-full w-max items-center">
													<FieldLabel>{t("new.status")}</FieldLabel>
													<StatusSelect type="project" onChange={(s) => field.handleChange(s.status_id)} />
													{isInvalid && <FieldError errors={field.state.meta.errors} />}
												</Field>
											);
										}}
									/>
								</div>
								<form.Field
									name="project_description"
									children={(field) => {
										const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
										return (
											<Field data-invalid={isInvalid}>
												<FieldLabel htmlFor={field.name}>{t("new.description")}</FieldLabel>
												<Editor
													id={field.name}
													placeholder={t("new.description-placeholder") + "..."}
													onChange={(v) => field.handleChange(JSON.stringify(v))}
												/>

												{isInvalid && <FieldError errors={field.state.meta.errors} />}
											</Field>
										);
									}}
								/>

								{config.projects?.allow_public_projects && (
									<form.Field
										name="project_visibility"
										children={(field) => {
											const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
											return (
												<Field data-invalid={isInvalid}>
													<FieldLabel htmlFor={field.name} className="flex items-center gap-1">
														{t("new.project-visibility")}
														<Tooltip delayDuration={200}>
															<TooltipTrigger>
																<HelpCircle size={10} />
															</TooltipTrigger>
															<TooltipContent side="top" className="max-w-50 text-center">
																<p>{t("new.project-visibility-help")}</p>
															</TooltipContent>
														</Tooltip>
													</FieldLabel>

													<RadioCardGroup
														value={field.state.value.toString()}
														onValueChange={(value) => field.handleChange(value === "1" ? 1 : 0)}
														className="grid grid-cols-2"
													>
														<RadioCardGroupItem
															id="private"
															value="0"
															title={t("new.visibility-private")}
															description={t("new.visibility-private-description")}
														/>
														<RadioCardGroupItem
															id="public"
															value="1"
															title={t("new.visibility-public")}
															description={t("new.visibility-public-description")}
														/>
													</RadioCardGroup>
													{isInvalid && <FieldError errors={field.state.meta.errors} />}
												</Field>
											);
										}}
									/>
								)}

								<div className="flex gap-4">
									<form.Field
										name="project_color"
										children={(field) => {
											const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
											return (
												<Field data-invalid={isInvalid}>
													<FieldLabel htmlFor={field.name}>{t("new.accent-color")}</FieldLabel>
													<ColorPicker value={field.state.value} onChange={(color) => field.handleChange(color)} />
													{isInvalid && <FieldError errors={field.state.meta.errors} />}
												</Field>
											);
										}}
									/>
									<form.Field
										name="project_icon"
										children={(field) => {
											const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
											return (
												<Field data-invalid={isInvalid}>
													<FieldLabel htmlFor={field.name}>{t("new.icon")}</FieldLabel>
													<IconSelector onSelect={(v) => field.handleChange(v)} />
													{isInvalid && <FieldError errors={field.state.meta.errors} />}
												</Field>
											);
										}}
									/>
								</div>
							</FieldGroup>
							<form.Subscribe
								selector={(state) => [state.canSubmit, state.isSubmitting]}
								children={([canSubmit, isSubmitting]) => (
									<DialogFooter>
										<Button variant="outline" type="button" onClick={closeNewProjectModal}>
											{t("new.cancel")}
										</Button>
										<Button type="submit" disabled={!canSubmit} loading={isSubmitting}>
											{t("new.create-project")}
										</Button>
									</DialogFooter>
								)}
							/>
						</form>
					</TabsContent>

					<TabsContent value="import">
						<form
							onSubmit={(e) => {
								e.preventDefault();
								importProject();
							}}
						>
							<FieldGroup className="py-4">
								<Field>
									<FieldLabel htmlFor="import_name">{t("new.project-name")}</FieldLabel>
									<Input id="import_name" value={importName} onChange={(e) => setImportName(e.target.value)} placeholder={t("new.project-name-placeholder")} />
								</Field>

								<Field>
									<FieldLabel htmlFor="import_file">{t("new.import-file")}</FieldLabel>
									<Dropzone
										id="import_file"
										accept="application/json,.json"
										files={importFile ? [importFile] : []}
										onFilesChange={(files) => setImportFile(files[0] ?? null)}
										description={t("new.import-file-help")}
									/>
								</Field>
							</FieldGroup>

							<DialogFooter>
								<Button variant="outline" type="button" onClick={closeNewProjectModal}>
									{t("new.cancel")}
								</Button>
								<Button type="submit" disabled={importName.trim() === "" || !importFile} loading={importing}>
									{t("new.import-project")}
								</Button>
							</DialogFooter>
						</form>
					</TabsContent>
				</Tabs>
			</DialogContent>
		</Dialog>
	);
}
