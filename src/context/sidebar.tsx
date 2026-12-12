// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Pin, Project } from "@/lib/common/server/entity-types";
import { AuthContext, useAuth } from "@auth";
import { createContext, useContext, useState } from "react";
import { fetch } from "@fetch";
import { useQuery } from "@tanstack/react-query";
import { useShortcut } from "./shortcuts";

export interface SidebarContext {
	open: boolean;
	setOpen: React.Dispatch<React.SetStateAction<boolean>>;
	notificationsOpen: boolean;
	setNotificationsOpen: React.Dispatch<React.SetStateAction<boolean>>;
	pins: Array<Pin & Project> | undefined;
}

const SidebarContext = createContext<SidebarContext | null>(null);

const fetchPinned = async (authContext: AuthContext) => {
	return await fetch<Pin, [Project]>(
		{
			method: "GET",
			url: "/pins",
			params: {
				pin_type: "project",
				columns: ["pin_id", "pin_associated_id", "pin_order_key"]
			}
		},
		authContext
	);
};

export function SidebarProvider({ children }: { children: React.ReactNode }) {
	const auth = useAuth();
	const [notificationsOpen, setNotificationsOpen] = useState(false);
	const [open, setOpen] = useState<boolean>(() => {
		const savedState = localStorage.getItem("sidebarOpen");
		if (savedState !== null) return JSON.parse(savedState);
		return window.innerWidth >= 768;
	});

	useShortcut("toggle-sidebar", () => setOpen((o) => !o));

	const { data: pins } = useQuery({
		queryKey: ["sidebar-pins", "project"],
		queryFn: () => fetchPinned(auth),
		enabled: auth.authenticated === true
	});

	return <SidebarContext.Provider value={{ open, setOpen, notificationsOpen, setNotificationsOpen, pins: pins ?? undefined }}>{children}</SidebarContext.Provider>;
}

export function useSidebar() {
	const context = useContext(SidebarContext);
	if (!context) {
		throw new Error("useSidebar must be used within an SidebarProvider");
	}
	return context;
}
