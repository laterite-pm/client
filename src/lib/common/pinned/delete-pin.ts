// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { sendServerRequest } from "@fetch";
import { AuthContext } from "@auth";

export const deletePin = async (pin_id: number, auth: AuthContext) => {
	return sendServerRequest(
		{
			url: `/pins/${pin_id}`,
			method: "DELETE"
		},
		auth
	);
};
