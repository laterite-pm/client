// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { scaleLinear } from "d3-scale";
import { line, curveMonotoneX } from "d3-shape";
import { cn } from "@/lib/common/utils";

export type Point = { x: number; y: number };

const PADDING_Y = 24;

type ChartContextValue = {
	id: string;
	width: number;
	height: number;
	sx: (x: number) => number;
	sy: (y: number) => number;
};

const ChartContext = createContext<ChartContextValue | null>(null);

function useChart() {
	const context = useContext(ChartContext);
	if (!context) throw new Error("Chart components must be rendered inside <Chart>");
	return context;
}

const accentColors = {
	primary: "text-primary",
	danger: "text-danger",
	success: "text-success",
	warning: "text-warning",
	info: "text-info",
	notice: "text-notice"
};

interface ChartProps extends Omit<React.ComponentPropsWithoutRef<"svg">, "width" | "height" | "color"> {
	/** Every series that will be drawn. Scales are fitted so all of them fit. */
	series: Point[][];
	/** Theme accent used for the line, highlight and markers. */
	color?: keyof typeof accentColors;
	/** Rendered height in pixels. The width always fills the container. */
	height?: number;
}

/**
 * Renders an SVG chart whose children (`ChartLine`, `ChartBaseline`, ...) share the same scales.
 */
export function Chart({ series, color = "primary", height = 160, className, children, ...props }: ChartProps) {
	const id = useId();
	const svgRef = useRef<SVGSVGElement>(null);
	const [width, setWidth] = useState(0);

	useEffect(() => {
		const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
		observer.observe(svgRef.current!);
		return () => observer.disconnect();
	}, []);

	const value = useMemo(() => {
		const points = series.flat();
		const xs = points.map((p) => p.x);
		const ys = points.map((p) => p.y);

		const sx = scaleLinear()
			.domain([Math.min(...xs), Math.max(...xs)])
			.range([0, width]);
		const sy = scaleLinear()
			.domain([Math.min(...ys), Math.max(...ys)])
			.range([height - PADDING_Y, PADDING_Y]);

		return { id, width, height, sx, sy };
	}, [series, width, height, id]);

	return (
		<ChartContext.Provider value={value}>
			<svg ref={svgRef} viewBox={`0 0 ${width} ${height}`} style={{ height }} className={cn("w-full", accentColors[color], className)} fill="none" {...props}>
				<defs>
					<linearGradient id={`${id}-highlight`} x1="0" y1="0" x2="0" y2="1">
						<stop offset="0" stopColor="currentColor" stopOpacity="0.08" />
						<stop offset="1" stopColor="currentColor" stopOpacity="0" />
					</linearGradient>

					<linearGradient id={`${id}-stroke`} x1="0" y1="0" x2="1" y2="0">
						<stop offset="0" stopColor="currentColor" stopOpacity="0.2" />
						<stop offset="0.5" stopColor="currentColor" />
						<stop offset="1" stopColor="currentColor" stopOpacity="0.8" />
					</linearGradient>

					<filter id={`${id}-glow`} x="-30%" y="-30%" width="140%" height="140%">
						<feGaussianBlur stdDeviation="4" result="blur" />
						<feMerge>
							<feMergeNode in="blur" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
				</defs>

				{width > 0 && children}
			</svg>
		</ChartContext.Provider>
	);
}

interface ChartLineProps {
	data: Point[];
	/** Draws a faint line without gradient or glow, for comparison series. */
	ghost?: boolean;
	/** Draws a dashed line in the accent color, for projected values. */
	dashed?: boolean;
}

export function ChartLine({ data, ghost = false, dashed = false }: ChartLineProps) {
	const { id, sx, sy } = useChart();

	const path =
		line<Point>()
			.x((p) => sx(p.x))
			.y((p) => sy(p.y))
			.curve(curveMonotoneX)(data) ?? "";

	if (ghost) return <path d={path} className="stroke-foreground" strokeOpacity="0.15" />;
	if (dashed) return <path d={path} stroke="currentColor" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 6" />;

	return <path d={path} stroke={`url(#${id}-stroke)`} strokeWidth="3" strokeLinecap="round" filter={`url(#${id}-glow)`} />;
}

/** Draws a dashed horizontal line at the given y value. */
export function ChartBaseline({ value }: { value: number }) {
	const { width, sy } = useChart();

	return <line x1={0} x2={width} y1={sy(value)} y2={sy(value)} className="stroke-foreground" strokeOpacity="0.3" strokeDasharray="4 4" />;
}

/** Highlights the area between two points and shows a label above it. */
export function ChartRange({ from, to, label }: { from: Point; to: Point; label?: React.ReactNode }) {
	const { id, height, sx } = useChart();

	return (
		<>
			<rect x={sx(from.x)} y={0} width={sx(to.x) - sx(from.x)} height={height} fill={`url(#${id}-highlight)`} />
			{label && (
				<text x={(sx(from.x) + sx(to.x)) / 2} y={20} textAnchor="middle" fontSize="14" className="fill-foreground">
					{label}
				</text>
			)}
		</>
	);
}

export function ChartMarker({ point }: { point: Point }) {
	const { sx, sy } = useChart();

	return (
		<g>
			<circle cx={sx(point.x)} cy={sy(point.y)} r="7" className="fill-background-overlay" />
			<circle cx={sx(point.x)} cy={sy(point.y)} r="3" className="fill-current" />
		</g>
	);
}
