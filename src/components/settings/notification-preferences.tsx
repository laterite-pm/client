// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useState } from "react";
import { createPortal } from "react-dom";
import { Bell, Info, Mail, RotateCcw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@auth";
import { fetch, sendServerRequest } from "@fetch";
import { cn } from "@/lib/common/utils";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { GroupedSelectionPanel } from "@/components/ui/grouped-selection";
import { Switch } from "@/components/ui/switch";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

type NotificationChannel = "inapp" | "email";
type NotificationScope = "project" | "task";

interface NotificationPreference {
	scope?: string | null;
	associated_id?: string | null;
	notification_type?: string | null;
	channel: NotificationChannel;
	enabled: boolean | null;
}

interface NotificationPreferencesProps {
	scope?: NotificationScope[];
	associatedId?: string;
	resourceType?: NotificationScope;
	/** When set, all preference controls are disabled and this message is shown above them. */
	disabledMessage?: string;
	onCancel?: () => void;
	className?: string;
	/** When set, the cancel and save buttons render inside this element instead of below the panel. `null` renders nothing until the element exists. */
	actionsContainer?: HTMLElement | null;
}

export function NotificationPreferences({ scope, associatedId = "", resourceType, disabledMessage, onCancel, className, actionsContainer }: NotificationPreferencesProps) {
	const auth = useAuth();
	const queryClient = useQueryClient();
	const { t } = useTranslation();
	const preferencesQueryKey = ["notifications", "preferences"];

	const [draft, setDraft] = useState<Record<string, boolean | null>>({});
	const [saving, setSaving] = useState(false);
	const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
	const [search, setSearch] = useState("");
	const [selectedGroupState, setSelectedGroup] = useState<string>();
	const { data: notificationTypes = [] } = useQuery({
		queryKey: ["notifications", "types"],
		queryFn: async () => (await fetch<string>({ method: "GET", url: "/notifications/types" }, auth)) ?? []
	});

	const { data: saved = {} } = useQuery({
		queryKey: preferencesQueryKey,
		queryFn: async () => {
			const rows = await fetch<NotificationPreference>({ method: "GET", url: "/notifications/preferences" }, auth);
			const entries = (rows ?? []).map((row) => [`${row.associated_id ?? ""}|${row.notification_type ?? row.scope ?? ""}|${row.channel}`, row.enabled]);
			return Object.fromEntries(entries) as Record<string, boolean>;
		}
	});

	const projectAssociationsQuery = useQuery({
		queryKey: ["task-project-associations", associatedId],
		queryFn: async () =>
			(await fetch<{ task_association_associated_id: string }>({ method: "GET", url: `/tasks/${associatedId}/associations/projects` }, auth, {
				throwOnError: true,
				showToastOnError: false
			})) ?? [],
		enabled: resourceType === "task" && !!associatedId
	});
	const projectInheritanceUnavailable = resourceType === "task" && !!associatedId && !projectAssociationsQuery.isSuccess;

	const groupedNotificationTypes = notificationTypes
		.filter((type) => !scope || scope.some((s) => type.startsWith(`${s}.`)))
		.reduce<Record<string, string[]>>((groups, type) => {
			const group = type.split(".")[0];
			groups[group] ??= [];
			groups[group].push(type);
			return groups;
		}, {});
	const selectedGroup = selectedGroupState ?? Object.keys(groupedNotificationTypes)[0];

	const getPreference = (key: string) => (key in draft ? draft[key] : saved[key]);

	const determineProjectPreference = (target: string, group: string, channel: NotificationChannel): boolean | undefined => {
		const appliesToProjects = resourceType === "task" && group === "task";
		if (!appliesToProjects) {
			return undefined;
		}

		const projectIds = (projectAssociationsQuery.data ?? []).map((association) => association.task_association_associated_id);

		const collectPreferences = (key: string) => projectIds.map((id) => getPreference(`${id}|${key}|${channel}`)).filter((value) => value != null);

		const targetPreferences = collectPreferences(target);
		if (targetPreferences.length > 0) {
			return targetPreferences.every(Boolean);
		}

		const groupPreferences = collectPreferences(group);
		if (groupPreferences.length > 0) {
			return groupPreferences.every(Boolean);
		}

		return undefined;
	};

	const isEnabled = (target: string, channel: NotificationChannel) => {
		const group = target.split(".")[0];

		return (
			getPreference(`${associatedId}|${target}|${channel}`) ??
			getPreference(`${associatedId}|${group}|${channel}`) ??
			determineProjectPreference(target, group, channel) ??
			getPreference(`|${target}|${channel}`) ??
			getPreference(`|${group}|${channel}`) ??
			getPreference(`||${channel}`) ??
			true
		);
	};

	const setPreference = (key: string, value: boolean | null) => {
		setDraft((current) => {
			const next = { ...current };
			delete next[key];
			if ((saved[key] ?? null) !== value) next[key] = value;
			return next;
		});
	};

	const groupPreferenceKeys = Object.keys({ ...saved, ...draft }).filter((key) => {
		const [keyAssociatedId, target] = key.split("|");
		return keyAssociatedId === associatedId && target.split(".")[0] === selectedGroup && getPreference(key) !== null;
	});

	const save = async () => {
		setSaving(true);
		const r = await sendServerRequest<never, [], NotificationPreference[]>(
			{
				method: "PUT",
				url: "/notifications/preferences",
				body: Object.entries(draft).map(([key, enabled]) => {
					const [keyAssociatedId, target, channel] = key.split("|");
					return {
						...(target.includes(".") ? { notification_type: target } : target ? { scope: target } : {}),
						...(keyAssociatedId ? { associated_id: keyAssociatedId } : {}),
						channel: channel as NotificationChannel,
						enabled
					};
				})
			},
			auth
		);
		setSaving(false);

		r.match(
			() => {
				queryClient.setQueryData<Record<string, boolean>>(preferencesQueryKey, (current = {}) => {
					const next = { ...current };
					for (const [key, value] of Object.entries(draft)) {
						if (value === null) delete next[key];
						else next[key] = value;
					}
					return next;
				});
				setDraft({});
				toast.success(t("settings:notifications.saved-toast"));
			},
			(err) => toast.error(err.status === 400 && err.message ? err.message : t("settings:notifications.error-toast"))
		);
	};

	const matchesSearch = (type: string) => t(`settings:notifications.events.${type}`).toLowerCase().includes(search.trim().toLowerCase());

	const visibleTypes = (groupedNotificationTypes[selectedGroup] ?? []).filter(matchesSearch);

	const actions = (
		<div className="flex justify-end gap-2">
			{(typeof onCancel !== "undefined" || Object.keys(draft).length > 0) && (
				<Button
					variant="outline"
					disabled={saving}
					onClick={() => {
						if (Object.keys(draft).length > 0) {
							setConfirmCancelOpen(true);
							return;
						}
						onCancel?.();
					}}
				>
					{t("common:cancel")}
				</Button>
			)}

			<AlertDialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t("settings:notifications.discard.title")}</AlertDialogTitle>
						<AlertDialogDescription>{t("settings:notifications.discard.description")}</AlertDialogDescription>
					</AlertDialogHeader>

					<AlertDialogFooter>
						<AlertDialogCancel>{t("settings:notifications.discard.keep")}</AlertDialogCancel>
						<AlertDialogAction
							variant="destructive"
							onClick={() => {
								setDraft({});
								setConfirmCancelOpen(false);
								onCancel?.();
							}}
						>
							{t("settings:notifications.discard.confirm")}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<Button disabled={Object.keys(draft).length === 0 || !!disabledMessage} loading={saving} onClick={save}>
				{t("common:save")}
			</Button>
		</div>
	);

	return (
		<div className="flex flex-col gap-4">
			{disabledMessage && (
				<Alert variant="info">
					<Info />
					<AlertTitle>{disabledMessage}</AlertTitle>
				</Alert>
			)}

			{projectInheritanceUnavailable && (
				<p role="status" className="text-foreground-muted text-sm">
					{t(projectAssociationsQuery.isError ? "settings:notifications.inheritance-error" : "settings:notifications.loading-inheritance")}
				</p>
			)}

			<GroupedSelectionPanel
				className={cn("h-[min(36rem,calc(100vh-15rem))] min-h-100", className)}
				contentClassName="min-w-120"
				groups={Object.entries(groupedNotificationTypes).map(([group, types]) => ({
					value: group,
					label: t(`settings:notifications.groups.${group}`),
					count: types.filter(matchesSearch).length
				}))}
				selectedGroup={selectedGroup}
				onGroupChange={setSelectedGroup}
				onSearchChange={setSearch}
			>
				<div className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center border-b px-4 py-2 sm:grid-cols-[minmax(0,1fr)_6rem_6rem]">
					<span className="text-foreground-muted text-xs font-semibold tracking-wide">{t("settings:notifications.notification")}</span>

					<span className="text-foreground-muted flex items-center justify-center gap-1.5 text-xs font-semibold">
						<Bell className="size-3.5" aria-hidden="true" />
						<span className="hidden sm:inline">{t("settings:notifications.inapp")}</span>
					</span>

					<span className="text-foreground-muted flex items-center justify-center gap-1.5 text-xs font-semibold">
						<Mail className="size-3.5" aria-hidden="true" />
						<span className="hidden sm:inline">{t("settings:notifications.email")}</span>
					</span>
				</div>

				{selectedGroup &&
					[selectedGroup, ...visibleTypes].map((target) => {
						const label =
							target === selectedGroup
								? t("settings:notifications.all-in-group", { group: t(`settings:notifications.groups.${target}`).toLowerCase() })
								: t(`settings:notifications.events.${target}`);

						return (
							<div
								key={target}
								className={cn(
									"border-border/40 grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center border-b px-4 py-3 transition-colors sm:grid-cols-[minmax(0,1fr)_6rem_6rem]",
									target === selectedGroup ? "bg-background-surface/60" : "hover:bg-background-surface"
								)}
							>
								{target === selectedGroup ? (
									<div className="flex min-w-0 flex-col items-start gap-0.5 pe-3">
										<span className="text-sm font-semibold">{label}</span>
										<Button
											variant="link"
											size="xs"
											icon={RotateCcw}
											className="text-foreground-muted h-auto px-0"
											disabled={groupPreferenceKeys.length === 0 || !!disabledMessage}
											onClick={() => groupPreferenceKeys.forEach((key) => setPreference(key, null))}
										>
											{associatedId
												? t("settings:notifications.use-defaults")
												: t("settings:notifications.reset-group", { group: t(`settings:notifications.groups.${target}`).toLowerCase() })}
										</Button>
									</div>
								) : (
									<span className="min-w-0 pe-3 text-sm font-medium">{label}</span>
								)}

								{(["inapp", "email"] as const).map((channel) => {
									const key = `${associatedId}|${target}|${channel}`;

									return (
										<div key={channel} className="flex flex-col items-center gap-1">
											<Switch
												disabled={projectInheritanceUnavailable || !!disabledMessage}
												checked={isEnabled(target, channel)}
												onCheckedChange={(checked) => setPreference(key, checked)}
												aria-label={t("settings:notifications.toggle-type", {
													type: label,
													channel: t(`settings:notifications.${channel}`)
												})}
											/>
											{associatedId &&
												(getPreference(key) == null ? (
													<span className="text-foreground-muted text-xs">{!projectInheritanceUnavailable && t("settings:notifications.inherited")}</span>
												) : (
													<Button
														variant="link"
														size="xs"
														icon={RotateCcw}
														className="h-auto px-0"
														title={t("settings:notifications.reset-cell")}
														disabled={!!disabledMessage}
														onClick={() => setPreference(key, null)}
													>
														{t("settings:notifications.custom")}
													</Button>
												))}
										</div>
									);
								})}
							</div>
						);
					})}

				{visibleTypes.length === 0 && (
					<div className="text-muted-foreground flex items-center justify-center px-4 py-8 text-center text-sm">{t("settings:notifications.no-results")}</div>
				)}
			</GroupedSelectionPanel>

			{actionsContainer === undefined ? actions : actionsContainer && createPortal(actions, actionsContainer)}
		</div>
	);
}

interface NotificationPreferencesDialogProps {
	scope: NotificationScope[];
	associatedId: string;
	resourceType?: NotificationScope;
	/** When set, all preference controls are disabled and this message is shown above them. */
	disabledMessage?: string;
	trigger?: React.ReactElement;
	open?: boolean;
	onOpenChange?: (open: boolean) => void;
}

export function NotificationPreferencesDialog({ scope, associatedId, resourceType, disabledMessage, trigger, open, onOpenChange }: NotificationPreferencesDialogProps) {
	const { t } = useTranslation();

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{trigger && <DialogTrigger render={trigger} />}

			<DialogContent className="sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>{t(`settings:notifications.scoped.${scope[0]}.title`)}</DialogTitle>
					<DialogDescription>{t(`settings:notifications.scoped.${scope[0]}.description`)}</DialogDescription>
				</DialogHeader>

				<NotificationPreferences
					scope={scope}
					associatedId={associatedId}
					resourceType={resourceType}
					disabledMessage={disabledMessage}
					onCancel={() => onOpenChange?.(false)}
				/>
			</DialogContent>
		</Dialog>
	);
}
