// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import Cropper, { Area } from "react-easy-crop";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const SVG_RENDER_SIZE = 2048;

/**
 * Creates an object URL for an image that is about to be cropped.
 *
 * The crop is rasterized at the image's natural size, so SVGs are first sized to
 * {@link SVG_RENDER_SIZE} on their longest side, based on their viewBox.
 */
export async function createCropImageUrl(file: File): Promise<string> {
	if (file.type !== "image/svg+xml") return URL.createObjectURL(file);

	const svg = new DOMParser().parseFromString(await file.text(), "image/svg+xml").documentElement;
	const [, , width, height] = svg
		.getAttribute("viewBox")!
		.trim()
		.split(/[\s,]+/)
		.map((value) => parseFloat(value));
	const scale = SVG_RENDER_SIZE / Math.max(width, height);
	svg.setAttribute("width", `${width * scale}`);
	svg.setAttribute("height", `${height * scale}`);

	return URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
}

interface ImageCropDialogProps {
	image: string;
	title: string;
	aspect: number;
	allowZoomOut?: boolean;
	onCancel: () => void;
	onCrop: (cropped: Blob) => void;
}

/**
 * Shows a dialog to crop an image. Render it only while cropping.
 *
 * @param image - URL of the source image to crop.
 * @param allowZoomOut - Allows zooming out past the crop area, so the whole image fits with transparent padding around it.
 * @param onCrop - Receives the cropped area as a PNG blob.
 */
export const ImageCropDialog: React.FC<ImageCropDialogProps> = ({ image, title, aspect, allowZoomOut = false, onCancel, onCrop }) => {
	const { t } = useTranslation();
	const [crop, setCrop] = useState({ x: 0, y: 0 });
	const [zoom, setZoom] = useState(1);
	const [minZoom, setMinZoom] = useState(1);
	const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

	const confirmCrop = async () => {
		if (!croppedAreaPixels) return;

		const sourceImage = new Image();
		sourceImage.src = image;
		await sourceImage.decode();

		const canvas = document.createElement("canvas");
		canvas.width = croppedAreaPixels.width;
		canvas.height = croppedAreaPixels.height;
		// The crop area can extend past the image when zoomed out; that part stays transparent.
		canvas.getContext("2d")!.drawImage(sourceImage, -croppedAreaPixels.x, -croppedAreaPixels.y);
		canvas.toBlob((blob) => onCrop(blob!), "image/png");
	};

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onCancel();
			}}
		>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
				</DialogHeader>

				<div className="bg-background-surface relative h-80 w-full overflow-hidden rounded-md">
					<Cropper
						image={image}
						crop={crop}
						zoom={zoom}
						aspect={aspect}
						minZoom={minZoom}
						restrictPosition={minZoom >= 1}
						onCropChange={setCrop}
						onZoomChange={setZoom}
						onCropComplete={(_, areaPixels) => setCroppedAreaPixels(areaPixels)}
						onMediaLoaded={(media) => {
							if (!allowZoomOut) return;

							// Zoom at which the whole image fits inside the crop area, with 20% extra room for padding.
							const imageAspect = media.naturalWidth / media.naturalHeight;
							setMinZoom(Math.min(imageAspect / aspect, aspect / imageAspect) * 0.8);
						}}
					/>
				</div>

				<label className="flex items-center gap-3">
					<span className="text-foreground-muted">{t("settings:organisation.crop.zoom")}</span>
					<input
						type="range"
						min={minZoom}
						max={3}
						step={0.01}
						value={zoom}
						onChange={(e) => setZoom(e.target.valueAsNumber)}
						className="accent-primary grow"
					/>
				</label>

				<DialogFooter>
					<Button variant="outline" onClick={onCancel}>
						{t("common:cancel")}
					</Button>
					<Button onClick={confirmCrop}>{t("settings:organisation.crop.confirm")}</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
