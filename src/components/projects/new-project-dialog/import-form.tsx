// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Dropzone } from "@/components/ui/dropzone";
import { Field, FieldLabel, FieldGroup } from "@/components/ui/field";
import { useGlobalDialog } from "@/context/dialog";

export const ImportForm: React.FC<{ showStart: () => void }> = ({ showStart }) => {
	const auth = useAuth();
	const navigate = useNavigate();
	const { t } = useTranslation("projects");
	const { closeNewProjectDialog } = useGlobalDialog();
	const [name, setName] = useState("");
	const [file, setFile] = useState<File | null>(null);
	const [importing, setImporting] = useState(false);

	const importProject = async () => {
		if (!file) return;

		setImporting(true);

		let data;
		try {
			data = JSON.parse(await file.text());
		} catch {
			toast.error(t("new.import-invalid-file"));
			setImporting(false);
			return;
		}

		const r = await sendServerRequest(
			{
				url: "/import/projects",
				method: "POST",
				body: { name, data }
			},
			auth
		);

		r.match(
			(r) => {
				if (r.status === 200) {
					toast.success(t("new.imported-toast"));
					navigate({ to: "/app/projects/$project_id", params: { project_id: r.data?.[0].project_id } });
					closeNewProjectDialog();
					showStart();
				}
			},
			(err) => {
				console.error(err);
				toast.error(err.message ?? t("new.import-error-toast"));
			}
		);

		setImporting(false);
	};

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				importProject();
			}}
		>
			<FieldGroup className="py-4">
				<Field>
					<FieldLabel htmlFor="import_name">{t("new.project-name")}</FieldLabel>
					<Input id="import_name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("new.project-name-placeholder")} />
				</Field>

				<Field>
					<FieldLabel htmlFor="import_file">{t("new.import-file")}</FieldLabel>
					<Dropzone
						id="import_file"
						accept="application/json,.json"
						files={file ? [file] : []}
						onFilesChange={(files) => setFile(files[0] ?? null)}
						description={t("new.import-file-help")}
					/>
				</Field>
			</FieldGroup>

			<DialogFooter>
				<Button variant="outline" type="button" onClick={showStart}>
					{t("new.back")}
				</Button>
				<Button type="submit" disabled={name.trim() === "" || !file} loading={importing}>
					{t("new.import-project")}
				</Button>
			</DialogFooter>
		</form>
	);
};
