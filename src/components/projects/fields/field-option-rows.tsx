// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useCallback, useState } from "react";
import { DragDropProvider, KeyboardSensor, PointerSensor, type DragDropEventHandlers } from "@dnd-kit/react";
import { useSortable } from "@dnd-kit/react/sortable";
import { pointerIntersection } from "@dnd-kit/collision";
import { GripVertical, Plus } from "lucide-react";
import { IconName } from "lucide-react/dynamic";
import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/common/utils";
import { orderKeyBetween } from "@/lib/common/order-key";

const OPTION_COLORS = ["#3B82F6", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#EC4899", "#14B8A6", "#64748B"];

const sensors = [
	PointerSensor.configure({
		activatorElements(source) {
			return [source.handle];
		}
	}),
	KeyboardSensor
];

export interface FieldOptionRow {
	id: string;
	name: string;
	color: string | null;
	icon: IconName | null | undefined;
	orderKey?: string;
	label?: string;
	actions: React.ReactNode;
}

interface FieldOptionRowsProps {
	options: FieldOptionRow[];
	onMove?: (optionId: string, orderKey: string) => Promise<void>;
	onAdd: (name: string, color: string) => void;
}

export const FieldOptionRows: React.FC<FieldOptionRowsProps> = ({ options, onMove, onAdd }) => {
	const { t } = useTranslation();
	const [localOptions, setLocalOptions] = useState<FieldOptionRow[] | null>(null);
	const [addOpen, setAddOpen] = useState(false);
	const [newName, setNewName] = useState("");
	const [colorOffset, setColorOffset] = useState(0);
	const newColor = OPTION_COLORS[(options.length + colorOffset) % OPTION_COLORS.length];

	const closeAdd = () => {
		setAddOpen(false);
		setNewName("");
		setColorOffset(0);
	};

	const onDragStart = useCallback<NonNullable<DragDropEventHandlers["onDragStart"]>>(() => {
		setLocalOptions(options);
	}, [options]);

	const onDragOver = useCallback<NonNullable<DragDropEventHandlers["onDragOver"]>>((event) => {
		event.preventDefault();
		const { source, target } = event.operation;

		if (!source || !target || source.id === target.id) return;

		setLocalOptions((prev) => {
			if (!prev) return prev;

			const from = prev.findIndex((o) => o.id === source.id);
			const to = prev.findIndex((o) => o.id === target.id);
			if (from === -1 || to === -1 || from === to) return prev;

			const next = [...prev];
			const [moved] = next.splice(from, 1);
			next.splice(to, 0, moved);
			return next;
		});
	}, []);

	const onDragEnd = useCallback<NonNullable<DragDropEventHandlers["onDragEnd"]>>(
		async (event) => {
			if (event.canceled || !localOptions || !onMove) {
				setLocalOptions(null);
				return;
			}

			const { source } = event.operation;
			const index = source ? localOptions.findIndex((o) => o.id === source.id) : -1;
			const originalIndex = source ? options.findIndex((o) => o.id === source.id) : -1;

			if (index === -1 || index === originalIndex) {
				setLocalOptions(null);
				return;
			}

			await onMove(localOptions[index].id, orderKeyBetween(localOptions[index - 1]?.orderKey, localOptions[index + 1]?.orderKey));
			setLocalOptions(null);
		},
		[localOptions, options, onMove]
	);

	return (
		<div className="flex flex-col gap-2">
			<DragDropProvider sensors={sensors} onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd}>
				{(localOptions ?? options).map((option, index) => (
					<OptionRow key={option.id} option={option} index={index} sortable={onMove !== undefined} />
				))}
			</DragDropProvider>

			{addOpen ? (
				<form
					className="border-primary bg-background flex items-center gap-3 rounded-md border px-3 py-2"
					onSubmit={(e) => {
						e.preventDefault();
						if (newName.trim().length === 0) return;

						onAdd(newName.trim(), newColor);

						setNewName("");
						setColorOffset(0);
					}}
				>
					{/* preventDefault keeps the focus in the input. */}
					<button
						type="button"
						onMouseDown={(e) => e.preventDefault()}
						onClick={() => setColorOffset(colorOffset + 1)}
						className="size-4 shrink-0 cursor-pointer rounded-full"
						style={{ backgroundColor: newColor }}
						aria-label={t("projects:fields.custom.options.change-color")}
						title={t("projects:fields.custom.options.change-color")}
					/>

					<input
						autoFocus
						value={newName}
						onChange={(e) => setNewName(e.target.value)}
						onBlur={() => {
							if (newName.trim().length === 0) closeAdd();
						}}
						onKeyDown={(e) => {
							if (e.key === "Escape") closeAdd();
						}}
						placeholder={t("projects:fields.custom.options.new-placeholder")}
						className="placeholder:text-foreground-muted min-w-0 flex-1 bg-transparent text-sm outline-none"
					/>
				</form>
			) : (
				<button
					type="button"
					onClick={() => setAddOpen(true)}
					className="border-border text-foreground-muted hover:text-foreground flex cursor-pointer items-center gap-3 rounded-md border border-dashed px-3 py-2 text-sm transition-colors"
				>
					<Plus className="size-4" />
					{t("projects:fields.custom.options.add")}
				</button>
			)}
		</div>
	);
};

const OptionRow: React.FC<{ option: FieldOptionRow; index: number; sortable: boolean }> = ({ option, index, sortable }) => {
	const { t } = useTranslation();

	const { ref, handleRef, isDragging } = useSortable({
		id: option.id,
		index,
		type: "field-option",
		accept: "field-option",
		collisionDetector: pointerIntersection,
		transition: {
			duration: 100,
			easing: "ease-out"
		}
	});

	return (
		<div
			ref={ref}
			className={cn(
				"group border-border bg-background relative flex items-center gap-3 overflow-hidden rounded-md border px-3 py-2",
				isDragging && "border-primary opacity-80"
			)}
		>
			{sortable && (
				<button ref={handleRef} type="button" className="text-foreground-muted cursor-grab" aria-label={t("projects:fields.custom.options.reorder")}>
					<GripVertical className="size-4" />
				</button>
			)}

			<Badge color={option.color ?? undefined} icon={option.icon ?? undefined}>
				{option.name}
			</Badge>

			<div className="text-foreground-muted grow text-right text-xs">{option.label}</div>

			<div className="bg-background absolute top-0 right-0 bottom-0 flex translate-x-3.5 items-center pr-2 pl-16 opacity-0 transition group-hover:translate-x-0 group-hover:opacity-100">
				{option.actions}
			</div>
		</div>
	);
};
