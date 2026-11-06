// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { sendServerRequest } from "@fetch";
import { AuthContext } from "@auth";

type SetPinOrderData = {
	previous_order_key?: string;
	next_order_key?: string;
};

export const setPinOrder = async (pin_id: number, order: SetPinOrderData, auth: AuthContext) => {
	return sendServerRequest<any, any, SetPinOrderData>(
		{
			url: `/pins/${pin_id}/set-order`,
			method: "PATCH",
			body: order
		},
		auth
	);
};
