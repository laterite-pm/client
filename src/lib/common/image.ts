// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { decode } from "blurhash";
import { File } from "./server/entity-types";

/**
 * Converts a BlurHash string into a base64 data URL.
 *
 * @param hash - BlurHash value to decode.
 * @param width - Output image width.
 * @param height - Output image height.
 * @returns Encoded PNG data URL.
 */
export function blurhashToDataURL(hash: string, width = 32, height = 32): string {
	const pixels = decode(hash, width, height);

	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;

	const ctx = canvas.getContext("2d");
	if (!ctx) return "";

	const imageData = ctx.createImageData(width, height);
	imageData.data.set(pixels);
	ctx.putImageData(imageData, 0, 0);

	return canvas.toDataURL("image/png");
}
export function getSmallestImageUrl(urls: File["urls"]) {
	return urls?.thumb ?? urls?.sm ?? urls?.md ?? urls?.lg ?? urls?.original ?? "";
}

export function getLargestImageUrl(urls: File["urls"]) {
	return urls?.lg ?? urls?.original ?? urls?.md ?? urls?.sm ?? urls?.thumb ?? "";
}

const IMAGE_SIZE_ORDER = ["thumb", "sm", "md", "lg", "original"] as const;

type ImageSize = (typeof IMAGE_SIZE_ORDER)[number];

/**
 * Resolves the best matching image size from the available ones.
 *
 * Returns `wished` if present, otherwise the closest larger size (excluding
 * `"original"`), then the closest smaller size, and finally `"original"` as a
 * last resort.
 *
 * @param available - Sizes that exist; a subset of {@link IMAGE_SIZE_ORDER}, order-independent.
 * @param wished - The desired size.
 * @returns The resolved {@link ImageSize}, or `undefined` if `available` is empty.
 */
export function resolveImageVariant(available: ImageSize[], wished: ImageSize): ImageSize | undefined {
	if (available.includes(wished)) {
		return wished;
	}

	const wishedRank = IMAGE_SIZE_ORDER.indexOf(wished);
	const availableRanks = new Set(available.map((s) => IMAGE_SIZE_ORDER.indexOf(s)));
	const originalRank = IMAGE_SIZE_ORDER.indexOf("original");

	for (let rank = wishedRank + 1; rank < IMAGE_SIZE_ORDER.length; rank++) {
		if (rank === originalRank) continue;
		if (availableRanks.has(rank)) return IMAGE_SIZE_ORDER[rank];
	}

	for (let rank = wishedRank - 1; rank >= 0; rank--) {
		if (availableRanks.has(rank)) return IMAGE_SIZE_ORDER[rank];
	}

	if (availableRanks.has(originalRank)) return "original";

	return undefined;
}
