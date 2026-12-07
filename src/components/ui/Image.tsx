// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { blurhashToDataURL, resolveImageVariant } from "@/lib/common/image";
import { File, MediaVariant } from "@/lib/common/server/entity-types";
import { cn } from "@/lib/common/utils";
import { useAuth } from "@auth";
import { useMemo } from "react";
import { apiHost } from "@/lib/common/api-host";

interface ImageProps {
	file: Pick<File, "file_name" | "urls" | "media_blurhash">;
	size?: MediaVariant;
	imgClassName?: string;
	containerClassName?: string;
}

export const Image: React.FC<ImageProps> = ({ file, size = "md", imgClassName, containerClassName }) => {
	const { activeSession } = useAuth();

	const variant = resolveImageVariant(Object.keys(file.urls) as MediaVariant[], size);
	const placeholder = useMemo(() => (file.media_blurhash ? blurhashToDataURL(file.media_blurhash) : undefined), [file.media_blurhash]);

	return (
		<figure className={cn("relative overflow-hidden", containerClassName)}>
			<div aria-hidden data-slot="img-blurhash" className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${placeholder})` }} />

			<img
				src={variant ? (activeSession?.host ?? apiHost) + file.urls[variant] : undefined}
				alt={file.file_name}
				className={cn("relative z-10 block", imgClassName)}
			/>
		</figure>
	);
};
