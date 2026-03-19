// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useEffect, useRef, useState } from "react";
import { useTaskSection } from "@/lib/common/tasks/usetasksection";
import { cn, focusAndSelectElement } from "@/lib/common/utils";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Loader } from "@/components/ui/loader";

interface TaskBoardSectionPlaceholderProps {
	onBlur: () => void;
	associatedId: string;
	previousOrderKey?: string;
	nextOrderKey?: string;
	queryKey: string[];
	position: number;
	setSectionSkeletonPosition: React.Dispatch<React.SetStateAction<number | null>>;
}

const TaskBoardSectionPlaceholder: React.FC<TaskBoardSectionPlaceholderProps> = ({
	onBlur,
	associatedId,
	previousOrderKey,
	nextOrderKey,
	queryKey,
	position,
	setSectionSkeletonPosition
}) => {
	const ref = useRef<HTMLParagraphElement>(null);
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
				}
			);
		}

		onBlur();
	};

	return (
		<div className="relative">
			{!title && <span className="text-foreground/50 pointer-events-none absolute top-2.5 left-2 select-none">{t("new-section-title-placeholder")}</span>}
			<p
				onKeyDown={(e) => {
					if (e.key === "Enter") {
						e.preventDefault();
						submit();
					} else if (e.key === "Escape") {
						e.preventDefault();
						setTitle("");
						onBlur();
					}
				}}
				ref={ref}
				suppressContentEditableWarning
				className="text-md ring-primary/20 border-primary my-1 h-max w-80 rounded border p-1.5 text-left font-bold ring-2 outline-none focus:ring-3"
				onBlur={submit}
				contentEditable
				onInput={(e) => setTitle(e.currentTarget.textContent ?? undefined)}
			></p>
		</div>
	);
};

export default TaskBoardSectionPlaceholder;

export function TaskBoardSectionSkeleton() {
	const [visible, setVisible] = useState(false);

	// Slowly transition in the loader so it does not flash
	useEffect(() => {
		setVisible(true);
	}, []);

	return (
		<div>
			<div className="shadow-shadow bg-background-surface flex h-max max-h-full w-80 min-w-80 flex-col gap-2 overflow-auto rounded-xl border p-3 shadow-xl transition-colors">
				<div className={cn("flex h-37.5 items-center justify-center transition-opacity delay-300 duration-2000 ease-out", visible ? "opacity-100" : "opacity-0")}>
					<Loader />
				</div>
			</div>
		</div>
	);
}
