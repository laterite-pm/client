// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { isValidElement, useState } from "react";
import {
	Combobox,
	ComboboxChip,
	ComboboxChips,
	ComboboxChipsInput,
	ComboboxContent,
	ComboboxEmpty,
	ComboboxInput,
	ComboboxItem,
	ComboboxList,
	ComboboxTrigger,
	ComboboxValue,
	useComboboxAnchor
} from "@/components/ui/combobox";
import { cn } from "@/lib/common/utils";
import { useTranslation } from "react-i18next";
import { AuthContext, useAuth } from "@auth";
import { User } from "@/lib/common/server/entity-types";
import { RowWithMeta } from "@/lib/common/server/fetch";
import { fetchSingle } from "@fetch";
import { UserAvatarRaw } from "./avatar";
import { useDebouncedValue } from "@tanstack/react-pacer";
import { useQuery } from "@tanstack/react-query";
import { Tooltip, TooltipContent, TooltipTrigger } from "./tooltip";

export type SelectableUser = Pick<User, "user_id" | "first_name" | "last_name">;

interface BaseUserSelectProps {
	children?: React.ReactNode;
	tooltipActive?: boolean;

	/** The tooltip text should be provided as a translation key */
	tooltipText?: string;

	/** Picks from this list instead of querying `/users`. */
	users?: SelectableUser[];

	/** User IDs omitted from the selectable options. */
	excludeIds?: string[];
}

type UserSelectProps =
	| (BaseUserSelectProps & {
			onChange?: (user_id: string) => void;
			multiple?: false;
	  })
	| (BaseUserSelectProps & {
			onChange?: (user_ids: string[]) => void;
			multiple: true;
	  });

const fetchUsers = async (search: string, authContext: AuthContext) => {
	return await fetchSingle<RowWithMeta<User>>(
		{
			method: "GET",
			url: "/users",
			params: {
				search,
				columns: ["first_name", "last_name", "user_id", "user_status"]
			}
		},
		authContext
	);
};

export function UserSelect(props: UserSelectProps) {
	const { children, tooltipActive = true, tooltipText = "users:select-tooltip", users: providedUsers, excludeIds } = props;
	const multiple = props.multiple === true;
	const auth = useAuth();
	const { t } = useTranslation(["common", "users"]);
	const anchorRef = useComboboxAnchor();
	const [search, setSearch] = useState("");
	const [debouncedSearch] = useDebouncedValue(search, { wait: 300 });
	const [open, setOpen] = useState(false);
	const [selected, setSelected] = useState<SelectableUser | SelectableUser[] | null>(multiple ? [] : null);

	const { data: fetchedUsers, isFetching } = useQuery({
		queryKey: ["users", "select", debouncedSearch],
		queryFn: async () => {
			const result = await fetchUsers(debouncedSearch, auth);
			return result?.data ?? [];
		},
		enabled: open && providedUsers === undefined
	});

	const searchQuery = search.trim().toLowerCase();
	const sourceUsers: SelectableUser[] =
		providedUsers !== undefined
			? providedUsers.filter((user) => !searchQuery || `${user.first_name} ${user.last_name}`.toLowerCase().includes(searchQuery))
			: (fetchedUsers ?? []);
	const users = excludeIds?.length ? sourceUsers.filter((user) => !excludeIds.includes(user.user_id)) : sourceUsers;

	const hasCustomTrigger = isValidElement(children);
	const selectedUsers = Array.isArray(selected) ? selected : selected ? [selected] : [];
	const items = [...users, ...selectedUsers.filter((selectedUser) => users.every((user) => user.user_id !== selectedUser.user_id))];

	const handleSelect = (value: SelectableUser | SelectableUser[] | null) => {
		if (!value) {
			return;
		}

		if (Array.isArray(value)) {
			if (props.multiple) {
				props.onChange?.(value.map((user) => user.user_id));
			}

			setSelected(value);
		} else {
			if (!props.multiple) {
				props.onChange?.(value.user_id);
			}

			setSelected(value);
			setOpen(false);
		}

		setSearch("");
	};

	return (
		<Combobox
			items={items}
			value={selected}
			multiple={multiple}
			open={open}
			inputValue={search}
			filter={null}
			itemToStringLabel={(user: SelectableUser) => `${user.first_name} ${user.last_name}`}
			isItemEqualToValue={(user, value) => user.user_id === value.user_id}
			onOpenChange={(value) => {
				setOpen(value);

				if (!value) {
					setSearch("");
				}
			}}
			onValueChange={handleSelect}
			onInputValueChange={(value, { reason }) => {
				setSearch(value);

				if (reason === "focus-out") {
					setOpen(false);
				} else if (reason === "input-change") {
					setOpen(true);
				}
			}}
		>
			<Tooltip delayDuration={200}>
				<TooltipTrigger asChild>
					{hasCustomTrigger ? (
						<ComboboxTrigger nativeButton={false} showIndicator={false} unstyled render={children} />
					) : multiple ? (
						<div>
							<ComboboxChips ref={anchorRef} className="min-w-44">
								<ComboboxValue>
									{(value: SelectableUser[]) => (
										<>
											{value.map((user) => (
												<ComboboxChip key={user.user_id} aria-label={`${user.first_name} ${user.last_name}`}>
													{user.first_name} {user.last_name}
												</ComboboxChip>
											))}
											<ComboboxChipsInput placeholder={value.length > 0 ? "" : t("users:select-tooltip")} />
										</>
									)}
								</ComboboxValue>
							</ComboboxChips>
						</div>
					) : (
						<ComboboxTrigger className="min-w-44">
							<span className={cn("truncate", selectedUsers.length === 0 && "text-muted-foreground")}>
								{selectedUsers.length > 0 ? `${selectedUsers[0].first_name} ${selectedUsers[0].last_name}` : t("users:select-tooltip")}
							</span>
						</ComboboxTrigger>
					)}
				</TooltipTrigger>

				{tooltipActive && (
					<TooltipContent side="top" className="max-w-50 text-center">
						<p>{t(tooltipText)}</p>
					</TooltipContent>
				)}
			</Tooltip>

			<ComboboxContent className={cn("p-0", hasCustomTrigger && "w-56")} align="start" anchor={!hasCustomTrigger && multiple ? anchorRef : undefined}>
				{(hasCustomTrigger || !multiple) && <ComboboxInput placeholder={t("common:searchbar-placeholder")} showTrigger={false} />}
				{isFetching && <div className="text-muted-foreground px-2 py-20 text-sm">Searching...</div>}
				<ComboboxEmpty>{t("users:not-found")}</ComboboxEmpty>
				<ComboboxList>
					{items.map((user) => (
						<ComboboxItem key={user.user_id} value={user}>
							<div className="flex items-center gap-3">
								<UserAvatarRaw user_id={user.user_id} first_name={user.first_name} last_name={user.last_name} />
								<span className="text-sm">
									{user.first_name} {user.last_name}
								</span>
							</div>
						</ComboboxItem>
					))}
				</ComboboxList>
			</ComboboxContent>
		</Combobox>
	);
}
