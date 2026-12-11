// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useAuth } from "@auth";
import { cx } from "class-variance-authority";
import { Link } from "@tanstack/react-router";
import { ChevronsUpDown, Cloud, SquareUser, Keyboard, LogOut, Settings, User, Users } from "lucide-react";
import { isTauri } from "@/lib/common/platform";
import { UserAvatarRaw } from "@/components/ui/avatar";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuShortcut,
	DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { useSidebar } from "@/context/sidebar";
import { useGlobalDialog } from "@/context/dialog";

const SidebarAccountMenu = () => {
	const { activeSession, signOut } = useAuth();
	const { open } = useSidebar();
	const { openAccountSwitcher } = useGlobalDialog();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<div
					className={cx(
						"text-sidebar-foreground hover:bg-sidebar-highlight/70 relative flex w-8 cursor-pointer items-center gap-2 overflow-hidden rounded-md p-0 transition-all",
						open ? "w-full justify-start p-1.5" : null
					)}
				>
					<UserAvatarRaw user_id={activeSession?.user_id} displayName={activeSession?.display_name} />

					<div className="flex min-w-0 flex-1 flex-col">
						<p className="truncate font-semibold">{activeSession?.display_name}</p>
						<p className="truncate text-xs">{activeSession?.host.replace("https://", "").replace("http://", "")}</p>
					</div>

					<ChevronsUpDown size="16" />
				</div>
			</DropdownMenuTrigger>

			<DropdownMenuContent className="mb-2 w-56" side="top">
				<DropdownMenuGroup>
					<DropdownMenuLabel>My Laterite</DropdownMenuLabel>
				</DropdownMenuGroup>

				<DropdownMenuSeparator />

				<DropdownMenuGroup>
					<Link to="/app/settings/profile">
						<DropdownMenuItem>
							<User />
							<span>Profile</span>
							<DropdownMenuShortcut>⇧⌘P</DropdownMenuShortcut>
						</DropdownMenuItem>
					</Link>

					<Link to="/app/settings/appearance">
						<DropdownMenuItem>
							<Settings />
							<span>Settings</span>
						</DropdownMenuItem>
					</Link>

					<DropdownMenuItem disabled>
						<Keyboard />
						<span>Keyboard shortcuts</span>
						<DropdownMenuShortcut>⌘K</DropdownMenuShortcut>
					</DropdownMenuItem>
				</DropdownMenuGroup>

				<DropdownMenuSeparator />

				<DropdownMenuGroup>
					<Link to="/app/settings/users">
						<DropdownMenuItem>
							<Users />
							<span>Team</span>
						</DropdownMenuItem>
					</Link>
				</DropdownMenuGroup>

				<DropdownMenuItem disabled>
					<Cloud />
					<span>API</span>
				</DropdownMenuItem>

				<DropdownMenuSeparator />

				{isTauri && (
					<DropdownMenuItem onClick={openAccountSwitcher}>
						<SquareUser />
						<span>Different Account</span>
					</DropdownMenuItem>
				)}

				<DropdownMenuItem onClick={signOut}>
					<LogOut />
					<span>Log out</span>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};

export default SidebarAccountMenu;
