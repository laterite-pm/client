// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { createFileRoute, Outlet } from "@tanstack/react-router";
import { PointerActivationConstraints } from "@dnd-kit/dom";
import { DragDropProvider, PointerSensor } from "@dnd-kit/react";
import Sidebar from "@/components/layout/sidebar";

export const Route = createFileRoute("/app")({
	component: AppLayout
});

// The default sensors also start a drag on a held press and on Enter/Space. On a draggable
// link that would swallow slow clicks, keyboard activation and the touch long-press context menu.
const sensors = [
	PointerSensor.configure({
		activationConstraints: [new PointerActivationConstraints.Distance({ value: 5 })],
		preventActivation: (event) => event.pointerType === "touch"
	})
];

function AppLayout() {
	return (
		<DragDropProvider sensors={sensors}>
			<div className="flex w-full">
				<Sidebar />
				<div className="relative flex-1 overflow-hidden">
					<Outlet />
				</div>
			</div>
		</DragDropProvider>
	);
}

export default AppLayout;
