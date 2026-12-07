// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import type { ComponentProps } from "react";
import { Chart, ChartBaseline, ChartLine, ChartMarker, ChartRange, type Point } from "./chart";

interface LineChartProps {
	data: Point[];
	compare?: Point[];
	/** Projected points after the last data point, drawn as a dashed continuation of the line. */
	forecast?: Point[];
	/** The two x values to highlight. Each snaps to the nearest data point. */
	range?: [number, number];
	/** Formats the difference in y between the two range points. When omitted, the range shows no label. */
	formatRangeLabel?: (delta: number) => string;
	baseline?: number;
	height?: ComponentProps<typeof Chart>["height"];
	color?: ComponentProps<typeof Chart>["color"];
}

export function LineChart({ data, compare, forecast, range, formatRangeLabel, baseline, height, color }: LineChartProps) {
	const [from, to] = range?.map((x) => data.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a))) ?? [];

	return (
		<Chart series={[data, compare ?? [], forecast ?? []]} height={height} color={color}>
			{baseline !== undefined && <ChartBaseline value={baseline} />}
			{from && to && <ChartRange from={from} to={to} label={formatRangeLabel?.(to.y - from.y)} />}
			{compare && <ChartLine data={compare} ghost />}

			<ChartLine data={data} />
			{forecast && <ChartLine data={[data[data.length - 1], ...forecast]} dashed />}

			{from && <ChartMarker point={from} />}
			{to && <ChartMarker point={to} />}
		</Chart>
	);
}
