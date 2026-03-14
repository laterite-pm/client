// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useRef, useState } from "react";
import { cn } from "@/lib/common/utils";

interface ResizableHeaderProps {
	children: React.ReactNode;
	/** CSS width, the variable of the column. */
	width: string;
	minWidth: number;
	onResize: (width: number) => void;
	onClick?: () => void;
	className?: string;
}

export const ResizableHeader: React.FC<ResizableHeaderProps> = ({ children, width, minWidth, onResize, onClick, className }) => {
	const [isResizing, setIsResizing] = useState(false);
	const resizedRef = useRef(false);
	const headerRef = useRef<HTMLDivElement>(null);

	const onMouseDown = (e: React.MouseEvent) => {
		if (!headerRef.current) return;

		e.preventDefault();
		setIsResizing(true);
		resizedRef.current = true;

		const startX = e.pageX;
		const startWidth = headerRef.current.offsetWidth;
		const onMouseMove = (moveEvent: MouseEvent) => onResize(Math.max(minWidth, startWidth + moveEvent.pageX - startX));

		const onMouseUp = () => {
			setIsResizing(false);

			// Release only after the click that ends this same resize has run.
			setTimeout(() => {
				resizedRef.current = false;
			}, 0);
			document.removeEventListener("mousemove", onMouseMove);
			document.removeEventListener("mouseup", onMouseUp);
		};

		document.addEventListener("mousemove", onMouseMove);
		document.addEventListener("mouseup", onMouseUp);
	};

	return (
		<div
			ref={headerRef}
			className={cn(className, onClick && "cursor-pointer")}
			style={{ width, minWidth: width }}
			onClick={() => {
				if (!resizedRef.current) onClick?.();
			}}
		>
			<div className="flex items-center">
				<span className="flex-1">{children}</span>

				<div onMouseDown={onMouseDown} className={cn("absolute top-0 right-0 h-full w-1 cursor-col-resize select-none", isResizing ? "bg-primary" : "hover:bg-border")} />
			</div>
		</div>
	);
};
