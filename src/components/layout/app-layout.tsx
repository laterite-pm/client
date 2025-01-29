// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import Sidebar from "./sidebar";
import { Outlet } from "@tanstack/react-router";

const AppLayout = () => {
	return (
		<>
			<Sidebar />
			<Outlet />
		</>
	)
}

export default AppLayout;
