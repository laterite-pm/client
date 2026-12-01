// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { format } from "date-fns";
import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { formatBytes } from "@/lib/common/files";
import { type File, type MediaVariant } from "@/lib/common/server/entity-types";

export function FileDetails({ file }: { file: File }) {
	const auth = useAuth();
	const { t } = useTranslation("files");

	const metadata: { label: string; value: string }[] = [
		{ label: "Uploaded by", value: `${file.first_name} ${file.last_name}` },
		{ label: "Created", value: format(new Date(file.file_created), "dd MMM yyyy, HH:mm") }
	];
	const largestVariant = Object.values(file.variants ?? {}).sort((a, b) => b.width - a.width)[0];
	if (largestVariant) {
		metadata.push({ label: "Dimensions", value: `${largestVariant.width} × ${largestVariant.height} px` });
		metadata.push({ label: "Format", value: largestVariant.mime_type.replace("image/", "").toUpperCase() });
	}
	if (file.upload_mime_type) metadata.push({ label: "Type", value: file.upload_mime_type });
	if (file.file_type !== "checklist") metadata.push({ label: "Size", value: formatBytes(file.upload_size ?? file.media_size ?? file.note_size) });
	if (file.media_duration !== null) metadata.push({ label: "Duration", value: `${file.media_duration}s` });

	const imageVariantUrls = Object.entries(file.urls ?? {}).filter(([key]) => key !== "download");

	return (
		<div className="bg-background flex max-h-[40dvh] min-h-0 flex-col border-t lg:max-h-none lg:border-t-0 lg:border-l">
			<p className="text-foreground line-clamp-2 shrink-0 border-b p-4 pr-10 text-base leading-snug font-semibold wrap-anywhere">{file.file_name}</p>

			<div className="min-h-0 grow overflow-y-auto p-4">
				<p className="text-foreground-muted text-xs font-medium tracking-wide uppercase">Details</p>
				<dl className="mt-1 divide-y">
					{metadata.map((item) => (
						<div key={item.label} className="flex items-start justify-between gap-4 py-2.5 text-sm">
							<dt className="text-foreground-muted shrink-0">{item.label}</dt>
							<dd className="text-right font-medium wrap-anywhere">{item.value}</dd>
						</div>
					))}
				</dl>
			</div>

			{file.urls?.download && (
				<div className="shrink-0 border-t p-3">
					<Button
						variant="outline"
						className="w-full"
						onClick={() => {
							const link = document.createElement("a");
							link.href = `${auth.activeSession.host}${file.urls.download}&download=true`;
							link.click();
						}}
					>
						<Download />
						Download
					</Button>
				</div>
			)}

			{imageVariantUrls.length > 0 && (
				<div className="shrink-0 border-t p-3">
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="outline" className="w-full">
								<Download />
								Download
							</Button>
						</DropdownMenuTrigger>

						<DropdownMenuContent align="end" className="w-56">
							<DropdownMenuGroup>
								<DropdownMenuLabel>Download</DropdownMenuLabel>
							</DropdownMenuGroup>
							<DropdownMenuSeparator />

							{imageVariantUrls.map(([key, variantUrl]) => (
								<DropdownMenuItem
									key={key}
									onClick={async () => {
										const url = new URL(variantUrl, window.location.href);
										url.searchParams.set("download", "true");
										const blob = await fetch(url).then((r) => r.blob());
										const objectUrl = URL.createObjectURL(blob);
										const link = document.createElement("a");
										link.href = objectUrl;
										link.download = file.file_name.replace(/(\.[^.]+)?$/, `-${key}$1`);
										link.click();
										URL.revokeObjectURL(objectUrl);
									}}
								>
									<Download />
									{t("variants." + key)}
									{file.variants?.[key as MediaVariant] && (
										<span className="text-foreground-muted ml-auto text-xs tabular-nums">
											{file.variants[key as MediaVariant]?.width} × {file.variants[key as MediaVariant]?.height}
										</span>
									)}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			)}
		</div>
	);
}
