// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { useTaskSection } from "@/lib/common/tasks/usetasksection";
import { cn, focusAndSelectElement } from "@/lib/common/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { useTaskList } from "./context";
import { Loader } from "@/components/ui/loader";

interface TaskListSectionPlaceholderProps {
	onBlur: () => void;
	previousOrderKey?: string;
	nextOrderKey?: string;
	position: number;
	setSectionSkeletonPosition: React.Dispatch<React.SetStateAction<number | null>>;
}

const TaskListSectionPlaceholder: React.FC<TaskListSectionPlaceholderProps> = ({ onBlur, previousOrderKey, nextOrderKey, position, setSectionSkeletonPosition }) => {
	const { associatedId, queryKey, displayStyle } = useTaskList();
	const ref = useRef<HTMLHeadingElement>(null);
	const queryClient = useQueryClient();
	const { t } = useTranslation("tasks");
	const { create } = useTaskSection();
	const [title, setTitle] = useState<string>();

	useEffect(() => {
		setTimeout(() => focusAndSelectElement(ref.current), 250);
	}, []);

	const submit = async () => {
		if (title) {
			setSectionSkeletonPosition(position);
			const result = await create({ sectionName: title, associatedId, previousOrderKey, nextOrderKey });

			result.match(
				async () => {
					await queryClient.refetchQueries({ queryKey, exact: true });
					setSectionSkeletonPosition(null);
				},
				(err) => {
					console.error(err);
					toast.error((err as Record<string, any>).message ?? err);
					setSectionSkeletonPosition(null);
				}
			);
		}

		onBlur();
	};

	return (
		<div
			className={cn(
				"flex h-10",
				displayStyle === "open" && "bg-background px-7",
				displayStyle === "open" && (position > 0 ? "mt-9" : "mt-6"),
				displayStyle === "boxed" && "bg-background-surface mx-7 mt-4 rounded-xl border border-dashed",
				displayStyle === "sheet" && "bg-background-surface border-b"
			)}
		>
			<div className="sticky left-0 flex items-center gap-2 px-3" style={{ width: "var(--task-list-column-task)", minWidth: "var(--task-list-column-task)" }}>
				<div className="bg-background-overlay h-4 w-1 rounded-xs" />

				<div className="relative grow">
					{!title && (
						<span className="text-foreground-muted pointer-events-none absolute left-1 text-sm font-medium select-none">{t("new-section-title-placeholder")}</span>
					)}
					<h3
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								e.currentTarget.blur();
							} else if (e.key === "Escape") {
								e.preventDefault();
								setTitle("");
								onBlur();
							}
						}}
						ref={ref}
						suppressContentEditableWarning
						className="bg-background ring-primary/40 w-max min-w-50 rounded px-1 text-sm font-medium ring-2 outline-none"
						onBlur={submit}
						contentEditable
						onInput={(e) => setTitle(e.currentTarget.textContent ?? undefined)}
					></h3>
				</div>
			</div>
		</div>
	);
};

export default TaskListSectionPlaceholder;

export function TaskListSectionSkeleton({ position }: { position: number }) {
	const [visible, setVisible] = useState(false);

	useEffect(() => {
		setVisible(true);
	}, []);

	return (
		<div
			className={cn(
				"flex h-22 items-center justify-center transition-opacity delay-300 duration-2000 ease-out",
				position > 0 ? "mt-9" : "mt-6",
				visible ? "opacity-100" : "opacity-0"
			)}
		>
			<Loader />
		</div>
	);
}
