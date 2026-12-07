// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Image } from "@/components/ui/Image";
import { type File } from "@/lib/common/server/entity-types";

const MAX_ZOOM = 8;

interface ImageView {
	zoom: number;
	x: number;
	y: number;
}

/**
 * Zooms a view while keeping the point under the anchor in place.
 *
 * @param viewport - Element the image is centered in; limits how far the image can be panned.
 * @param anchorX - Horizontal anchor position, relative to the viewport center.
 * @param anchorY - Vertical anchor position, relative to the viewport center.
 */
function zoomImageView(view: ImageView, viewport: HTMLElement, zoom: number, anchorX: number, anchorY: number): ImageView {
	const nextZoom = Math.min(MAX_ZOOM, Math.max(1, zoom));
	const maxX = (viewport.clientWidth * (nextZoom - 1)) / 2;
	const maxY = (viewport.clientHeight * (nextZoom - 1)) / 2;

	return {
		zoom: nextZoom,
		x: Math.min(maxX, Math.max(-maxX, anchorX - ((anchorX - view.x) * nextZoom) / view.zoom)),
		y: Math.min(maxY, Math.max(-maxY, anchorY - ((anchorY - view.y) * nextZoom) / view.zoom))
	};
}

/**
 * Shows an image that fills its parent and can be zoomed and panned.
 * Zooms with ctrl/cmd + wheel, a trackpad pinch, a double click or the controls.
 */
export function ZoomableImage({ file }: { file: File }) {
	const viewportRef = useRef<HTMLDivElement>(null);
	const [view, setView] = useState<ImageView>({ zoom: 1, x: 0, y: 0 });

	// React registers wheel listeners as passive, which makes preventDefault a no-op.
	useEffect(() => {
		const viewport = viewportRef.current;
		if (!viewport) return;

		const onWheel = (event: WheelEvent) => {
			event.preventDefault();

			// Trackpad pinches also arrive as ctrl+wheel. Without a modifier the wheel pans.
			if (!event.ctrlKey && !event.metaKey) {
				setView((current) => {
					const maxX = (viewport.clientWidth * (current.zoom - 1)) / 2;
					const maxY = (viewport.clientHeight * (current.zoom - 1)) / 2;
					return {
						zoom: current.zoom,
						x: Math.min(maxX, Math.max(-maxX, current.x - event.deltaX)),
						y: Math.min(maxY, Math.max(-maxY, current.y - event.deltaY))
					};
				});
				return;
			}

			const rect = viewport.getBoundingClientRect();
			const factor = Math.exp(-event.deltaY * 0.005);
			setView((current) => zoomImageView(current, viewport, current.zoom * factor, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2));
		};

		viewport.addEventListener("wheel", onWheel, { passive: false });
		return () => viewport.removeEventListener("wheel", onWheel);
	}, []);

	return (
		<div className="relative size-full overflow-hidden">
			<div
				ref={viewportRef}
				className={`[container-type:size] absolute inset-0 flex touch-none items-center justify-center p-4 ${view.zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`}
				onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
				onPointerMove={(event) => {
					if (event.buttons !== 1 || view.zoom === 1) return;
					const maxX = (event.currentTarget.clientWidth * (view.zoom - 1)) / 2;
					const maxY = (event.currentTarget.clientHeight * (view.zoom - 1)) / 2;
					setView({
						zoom: view.zoom,
						x: Math.min(maxX, Math.max(-maxX, view.x + event.movementX)),
						y: Math.min(maxY, Math.max(-maxY, view.y + event.movementY))
					});
				}}
				onDoubleClick={(event) => {
					if (view.zoom > 1) {
						setView({ zoom: 1, x: 0, y: 0 });
						return;
					}
					const rect = event.currentTarget.getBoundingClientRect();
					setView(zoomImageView(view, event.currentTarget, 2.5, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2));
				}}
			>
				<div className="pointer-events-none select-none" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
					<Image file={file} size="lg" containerClassName="ring-foreground/10 rounded-md shadow-lg ring-1" imgClassName="max-h-[100cqh] max-w-[100cqw]" />
				</div>
			</div>

			<div className="bg-background/85 absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border p-1 shadow-md backdrop-blur-sm *:rounded-full">
				<Button
					variant="ghost"
					size="icon-xs"
					aria-label="Zoom out"
					disabled={view.zoom === 1}
					onClick={() => {
						if (viewportRef.current) setView(zoomImageView(view, viewportRef.current, view.zoom / 1.5, 0, 0));
					}}
				>
					<ZoomOut />
				</Button>

				<Button variant="ghost" size="xs" className="w-12 tabular-nums" aria-label="Reset zoom" onClick={() => setView({ zoom: 1, x: 0, y: 0 })}>
					{Math.round(view.zoom * 100)}%
				</Button>

				<Button
					variant="ghost"
					size="icon-xs"
					aria-label="Zoom in"
					disabled={view.zoom === MAX_ZOOM}
					onClick={() => {
						if (viewportRef.current) setView(zoomImageView(view, viewportRef.current, view.zoom * 1.5, 0, 0));
					}}
				>
					<ZoomIn />
				</Button>
			</div>
		</div>
	);
}
