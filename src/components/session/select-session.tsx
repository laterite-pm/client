// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Check, Plus } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { initials } from "@/lib/common/utils";
import { Avatar, avatarColorVariants, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@auth";
import { DisplaySession } from "@/lib/common/auth";
import { getUserColor } from "@/lib/common/user-color";
import { useGlobalDialog } from "@/context/dialog";

export function AccountSwitcher() {
	if (import.meta.env.VITE_PLATFORM === "web") return null;

	const { t } = useTranslation("auth");
	const { sessions, activeSession, setActiveSession } = useAuth();
	const { accountSwitcher, openAccountSwitcher, closeAccountSwitcher } = useGlobalDialog();

	const onSelect = (s: DisplaySession) => {
		closeAccountSwitcher();
		if (activeSession?.host === s.host && activeSession?.user_id === s.user_id) return;
		setActiveSession(s.host, s.user_id);
	};

	const onAddAccount = async () => {
		closeAccountSwitcher();
		try {
			await invoke("open_connect_window");
		} catch (e) {
			console.error(e);
			toast(String(e));
		}
	};

	return (
		<Dialog open={accountSwitcher.open} onOpenChange={(open) => (open ? openAccountSwitcher() : closeAccountSwitcher())}>
			<DialogContent showCloseButton={false} className="border-none bg-transparent p-0 shadow-none sm:max-w-md">
				<DialogTitle className="sr-only">{t("switch-account.title")}</DialogTitle>
				<Command className="rounded-lg border shadow-md">
					<CommandInput placeholder={t("switch-account.search-placeholder")} />
					<CommandList>
						<CommandEmpty>{t("switch-account.empty")}</CommandEmpty>
						<CommandGroup>
							{sessions.map((s) => {
								const isActive = activeSession?.host === s.host && activeSession?.user_id === s.user_id;
								return (
									<CommandItem
										key={`${s.host}|${s.user_id}`}
										value={`${s.display_name} ${s.email} ${s.host}`}
										onSelect={() => onSelect(s)}
										className="text-foreground hover:bg-active-background-muted/40 flex w-full cursor-pointer items-center gap-2 rounded-md p-1.5 transition-all"
									>
										<Avatar className="h-10 w-10 text-sm">
											<AvatarFallback className={avatarColorVariants[getUserColor(s.user_id ?? "primary")]}>
												{initials(s?.display_name)}
											</AvatarFallback>
										</Avatar>

										<div className="flex min-w-0 flex-1 flex-col">
											<p className="truncate font-semibold">{s?.display_name}</p>
											<p className="text-muted-foreground truncate text-xs">
												{s?.host.replace("https://", "").replace("http://", "")}
											</p>
										</div>
										{isActive && <Check className="ml-auto h-5 w-5" />}
									</CommandItem>
								);
							})}
						</CommandGroup>
					</CommandList>
					<div className="border-t p-2">
						<Button variant="ghost" className="w-full justify-start" onClick={onAddAccount}>
							<Plus />
							{t("switch-account.add-account")}
						</Button>
					</div>
				</Command>
			</DialogContent>
		</Dialog>
	);
}
