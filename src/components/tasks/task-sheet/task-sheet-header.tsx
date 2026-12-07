// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { ArrowRightToLine, EllipsisVerticalIcon, Expand, SidebarClose, X } from "lucide-react";
import { useGlobalDialog } from "@/context/dialog";
import { TaskSheetMenu } from "./task-sheet-menu";
import { Button } from "@/components/ui/button";

interface TaskSheetHeaderProps {
	onlyShowClose?: boolean;
}

export const TaskSheetHeader: React.FC<TaskSheetHeaderProps> = ({ onlyShowClose = false }) => {
	const { closeTaskSheet, setTaskSheet, taskSheet } = useGlobalDialog();

	return (
		<div className="flex justify-between">
			<Button size="icon-xs" variant="ghost" onClick={closeTaskSheet}>
				{taskSheet.expanded ? <X className="size-4" /> : <ArrowRightToLine className="size-4" />}
			</Button>

			{!onlyShowClose && (
				<div className="flex">
					<Button size="icon-xs" variant="ghost" onClick={() => setTaskSheet((ts) => ({ ...ts, expanded: !ts.expanded }))}>
						{taskSheet.expanded ? <SidebarClose className="size-4 rotate-180" /> : <Expand className="size-4" />}
					</Button>

					{taskSheet.taskId && (
						<TaskSheetMenu taskId={taskSheet.taskId}>
							<Button size="icon-xs" variant="ghost">
								<EllipsisVerticalIcon className="size-4" />
							</Button>
						</TaskSheetMenu>
					)}
				</div>
			)}
		</div>
	);
};
