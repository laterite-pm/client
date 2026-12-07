// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Pin } from "@/lib/common/server/entity-types";
import { sendServerRequest } from "@fetch";
import { AuthContext } from "@auth";

type CreatePinData = {
	associated_id: string;
	pin_type: Pin["pin_type"];
};

export const newPin = async (type: Pin["pin_type"], associated_id: string, auth: AuthContext) => {
	return sendServerRequest<any, any, CreatePinData>(
		{
			url: "/pins/create",
			method: "POST",
			body: {
				associated_id,
				pin_type: type
			}
		},
		auth
	);
};
