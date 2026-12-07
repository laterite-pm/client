// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { FileTextIcon, UploadIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/common/utils";
import { Button, buttonVariants } from "@/components/ui/button";

interface DropzoneProps {
	id?: string;
	files: File[];
	onFilesChange: (files: File[]) => void;
	/** Same format as the `accept` attribute of a file input. Also applied to dropped files. */
	accept?: string;
	/** When false, the drop area is hidden once a file is selected. */
	multiple?: boolean;
	/** Replaces the default "Drag and drop or click to browse." line. */
	description?: string;
	disabled?: boolean;
	className?: string;
}

function Dropzone({ id, files, onFilesChange, accept, multiple = false, description, disabled, className }: DropzoneProps) {
	const { t } = useTranslation("common");
	const [dragging, setDragging] = useState(false);

	const addFiles = (added: File[]) => {
		if (added.length === 0) return;
		onFilesChange(multiple ? [...files, ...added] : [added[0]]);
	};

	return (
		<div data-slot="dropzone" className={cn("flex w-full flex-col gap-2", className)}>
			<label
				onDragOver={(e) => {
					e.preventDefault();
					if (!disabled) setDragging(true);
				}}
				onDragLeave={() => setDragging(false)}
				onDrop={(e) => {
					e.preventDefault();
					setDragging(false);
					if (disabled) return;

					addFiles(
						Array.from(e.dataTransfer.files).filter((file) => {
							if (!accept) return true;

							return accept.split(",").some((type) => {
								const accepted = type.trim().toLowerCase();
								if (accepted.startsWith(".")) return file.name.toLowerCase().endsWith(accepted);
								if (accepted.endsWith("/*")) return file.type.startsWith(accepted.slice(0, -1));
								return file.type === accepted;
							});
						})
					);
				}}
				className={cn(
					"border-input-border bg-input",
					"group/dropzone flex w-full cursor-pointer flex-col items-center rounded-xl border px-4 py-6 text-center",
					"transition-colors",
					"has-focus-visible:border-primary has-focus-visible:ring-primary/20 has-focus-visible:ring-3",
					dragging && "border-primary bg-primary/5",
					disabled && "cursor-not-allowed opacity-50",
					!multiple && files.length > 0 && "hidden"
				)}
			>
				<input
					id={id}
					type="file"
					accept={accept}
					multiple={multiple}
					disabled={disabled}
					className="sr-only"
					onChange={(e) => {
						addFiles(Array.from(e.target.files ?? []));
						// Lets the same file be selected again after it was removed.
						e.target.value = "";
					}}
				/>
				<div className="bg-background-elevated text-foreground-muted pointer-events-none mb-3 flex size-9 items-center justify-center rounded-lg">
					<UploadIcon className="size-4" />
				</div>
				<p className="pointer-events-none text-sm font-semibold">{multiple ? t("dropzone.upload-files") : t("dropzone.upload-file")}</p>
				<p className="text-foreground-muted pointer-events-none text-sm">{description ?? t("dropzone.description")}</p>
				<span
					className={cn(
						buttonVariants({ variant: "outline" }),
						"pointer-events-none mt-3 px-4",
						!disabled && "group-hover/dropzone:bg-background-elevated"
					)}
				>
					{multiple ? t("dropzone.browse-files") : t("dropzone.browse-file")}
				</span>
			</label>

			{files.map((file, index) => (
				<div key={`${file.name}-${index}`} className="border-input-border bg-input flex items-center gap-3 rounded-xl border p-2">
					<div className="bg-background-elevated text-foreground-muted flex size-9 shrink-0 items-center justify-center rounded-lg">
						<FileTextIcon className="size-4" />
					</div>
					<div className="min-w-0 flex-1">
						<p className="truncate text-sm font-medium">{file.name}</p>
						<p className="text-foreground-muted text-xs">
							{file.size < 1024 * 1024 ? `${(file.size / 1024).toFixed(1)} KB` : `${(file.size / (1024 * 1024)).toFixed(1)} MB`}
						</p>
					</div>
					<Button
						type="button"
						variant="ghost-muted"
						size="icon-sm"
						icon={XIcon}
						aria-label={t("dropzone.remove", { name: file.name })}
						disabled={disabled}
						onClick={() => onFilesChange(files.filter((_, i) => i !== index))}
					/>
				</div>
			))}
		</div>
	);
}

export { Dropzone };
