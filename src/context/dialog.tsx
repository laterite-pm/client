// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { TaskAssociationType } from "@/lib/common/server/association-types";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

type TaskSheet = {
	open: boolean;
	taskId: string | undefined;
	associatedId?: string;
	associationType?: TaskAssociationType;
	expanded?: boolean;
};

type FileDialog = {
	open: boolean;
	fileId: string | undefined;
};

type TaskScheduleDialog = {
	open: boolean;
	taskId: string | undefined;
};

type NewProjectDialog = {
	open: boolean;
};

type AccountSwitcher = {
	open: boolean;
};

export interface DialogActions {
	setTaskSheet: React.Dispatch<React.SetStateAction<TaskSheet>>;
	closeTaskSheet: () => void;

	openFileDialog: (fileId: string) => void;
	closeFileDialog: () => void;

	setTaskScheduleDialog: React.Dispatch<React.SetStateAction<TaskScheduleDialog>>;
	closeTaskScheduleDialog: () => void;

	openNewProjectDialog: () => void;
	closeNewProjectDialog: () => void;

	openAccountSwitcher: () => void;
	closeAccountSwitcher: () => void;
}

export interface DialogContext extends DialogActions {
	anyDialogOpen: boolean;
	taskSheet: TaskSheet;
	fileDialog: FileDialog;
	taskScheduleDialog: TaskScheduleDialog;
	newProjectDialog: NewProjectDialog;
	accountSwitcher: AccountSwitcher;
}

const DialogContext = createContext<DialogContext | null>(null);

// The actions never change, so components that only open or close a dialog
// subscribe to this context and are left alone when a dialog's state changes.
const DialogActionsContext = createContext<DialogActions | null>(null);

const taskSheetExpandedStorageKey = "taskSheetExpanded";

export function DialogProvider({ children }: { children: React.ReactNode }) {
	const [taskSheet, setTaskSheetState] = useState<TaskSheet>(() => ({
		open: false,
		taskId: undefined,
		expanded: localStorage.getItem(taskSheetExpandedStorageKey) === "true",
		associatedId: undefined
	}));
	const [fileDialog, setFileDialog] = useState<FileDialog>({ open: false, fileId: undefined });
	const [taskScheduleDialog, setTaskScheduleDialog] = useState<TaskScheduleDialog>({ open: false, taskId: undefined });
	const [newProjectDialog, setNewProjectDialog] = useState<NewProjectDialog>({ open: false });
	const [accountSwitcher, setAccountSwitcher] = useState<AccountSwitcher>({ open: false });

	useEffect(() => {
		localStorage.setItem(taskSheetExpandedStorageKey, JSON.stringify(taskSheet.expanded ?? false));
	}, [taskSheet.expanded]);

	const anyDialogOpen = taskSheet.open || fileDialog.open || newProjectDialog.open;

	const actions = useMemo<DialogActions>(
		() => ({
			// The expanded state of the sheet is a user preference and survives
			// whatever opens or closes it.
			setTaskSheet: (value) => {
				setTaskSheetState((current) => {
					const next = typeof value === "function" ? value(current) : value;
					return { ...next, expanded: next.expanded ?? current.expanded ?? false };
				});
			},
			closeTaskSheet: () => {
				setTaskSheetState((current) => ({
					open: false,
					taskId: undefined,
					expanded: current.expanded,
					associatedId: undefined,
					associationType: undefined
				}));
			},
			openFileDialog: (fileId) => setFileDialog({ open: true, fileId }),
			closeFileDialog: () => setFileDialog({ open: false, fileId: undefined }),
			setTaskScheduleDialog,
			closeTaskScheduleDialog: () => setTaskScheduleDialog({ open: false, taskId: undefined }),
			openNewProjectDialog: () => setNewProjectDialog({ open: true }),
			closeNewProjectDialog: () => setNewProjectDialog({ open: false }),
			openAccountSwitcher: () => setAccountSwitcher({ open: true }),
			closeAccountSwitcher: () => setAccountSwitcher({ open: false })
		}),
		[]
	);

	return (
		<DialogActionsContext.Provider value={actions}>
			<DialogContext.Provider value={{ ...actions, taskSheet, fileDialog, taskScheduleDialog, newProjectDialog, accountSwitcher, anyDialogOpen }}>
				{children}
			</DialogContext.Provider>
		</DialogActionsContext.Provider>
	);
}

/**
 * Reads the state of every global dialog along with the actions. Re-renders
 * whenever any dialog opens or closes.
 *
 * @throws {Error} When used outside of a DialogProvider.
 */
export function useGlobalDialog() {
	const context = useContext(DialogContext);
	if (!context) {
		throw new Error("useGlobalDialog must be used within a DialogProvider");
	}
	return context;
}

/**
 * Opens and closes the global dialogs without re-rendering on their state.
 *
 * @throws {Error} When used outside of a DialogProvider.
 */
export function useGlobalDialogActions() {
	const context = useContext(DialogActionsContext);
	if (!context) {
		throw new Error("useGlobalDialogActions must be used within a DialogProvider");
	}
	return context;
}
