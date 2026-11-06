// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { meQueryOptions } from "@/lib/common/permission";
import { UserSettings } from "@/lib/common/server/entity-types";

/**
 * Saves settings of the current user. The cached user is updated before the
 * server has answered, so whatever reads the settings follows right away. A
 * failed save puts back what the server holds.
 */
export const useUpdateUserSettings = () => {
	const auth = useAuth();
	const queryClient = useQueryClient();

	return async (settings: UserSettings) => {
		queryClient.setQueryData(meQueryOptions(auth).queryKey, (me) => me && { ...me, settings: { ...me.settings, ...settings } });

		const result = await sendServerRequest({ url: "/auth/me/settings/update", method: "PUT", body: settings }, auth);

		if (result.isErr()) {
			console.error(result.error);
			toast.error((result.error as Record<string, any>).message ?? result.error);
			queryClient.invalidateQueries({ queryKey: meQueryOptions(auth).queryKey });
		}
	};
};
