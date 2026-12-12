// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Calendar, CircleCheck, CircleDot, Flag, History, Import, ListChecks, Move, Pencil, SquarePen, Trash, UserCheck, UserMinus, Users } from "lucide-react";
import { Activity, ActivityItem } from "@/components/ui/activity";
import { Trans } from "react-i18next";
import { UserDisplay } from "@/components/users/UserDisplay";
import { formatDistanceToNow } from "date-fns";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { CustomField } from "@/lib/common/server/entity-types";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@auth";
import { fetch } from "@fetch";
import { useIntersectionObserver } from "@/lib/common/intersection";
import { formatDate } from "@/lib/common/dates";
import { Loader } from "@/components/ui/loader";
import { useTaskSheet } from "./context";

const formatDueDate = (start?: string, end?: string): string | undefined => {
	if (!start && !end) return undefined;
	return formatDate(start ?? end!, end, { weekday: true });
};

const getFieldName = (fieldName: string): string => {
	const nameMap: Record<string, string> = {
		task_name: "name",
		task_description: "description",
		task_status: "status",
		task_due_start: "start date",
		task_due_end: "end date",
		section_name: "name",
		section_color: "color"
	};

	return (
		nameMap[fieldName] ||
		fieldName
			.replace(/_/g, " ")
			.replace(/^task /, "")
			.replace(/^section /, "")
	);
};

/** Renders the value a custom field held, null when the field was empty. */
const getFieldValue = (field: CustomField, value: unknown): React.ReactElement | null => {
	if (value === null || value === undefined) return null;

	if (field.field_type === "select" || field.field_type === "tags") {
		// A select field holds the id of one option, a tags field a list of them.
		const optionIds: string[] = Array.isArray(value) ? value : [value];
		if (optionIds.length === 0) return null;

		return (
			<span className="inline-flex gap-1 align-middle">
				{optionIds.map((optionId) => {
					const option = field.options.find((option) => option.option_id === optionId);

					return option ? (
						<Badge key={optionId} size="sm" color={option.option_color ?? undefined} icon={option.option_icon ?? undefined}>
							{option.option_name}
						</Badge>
					) : (
						<Badge key={optionId} size="sm" variant="gray">
							<Trans i18nKey="activity:tasks.deleted-option" />
						</Badge>
					);
				})}
			</span>
		);
	}

	if (field.field_type === "date") {
		// Only an object when the field holds a range.
		const range = typeof value === "object" ? (value as { start: string; end: string | null }) : null;

		return (
			<Badge size="sm" variant="gray">
				{range ? formatDate(range.start, range.end) : formatDate(value as string)}
			</Badge>
		);
	}

	return (
		<Badge size="sm" variant="gray">
			{`${value}`}
		</Badge>
	);
};

const getActivityIcon = (action: string) => {
	switch (action) {
		case "create":
			return <ListChecks />;
		case "import":
			return <Import />;
		case "add-collaborator":
			return <Users />;
		case "remove-collaborator":
			return <UserMinus />;
		case "set-assignee":
			return <UserCheck />;
		case "set-due":
			return <Calendar />;
		case "set-priority":
			return <Flag />;
		case "set-field":
			return <SquarePen />;
		case "set-closed":
			return <CircleCheck />;
		case "set-open":
			return <CircleDot />;
		case "trash":
			return <Trash />;
		case "restore":
			return <History />;
		case "section-move":
			return <Move />;
		case "update":
			return <Pencil />;
		default:
			return <ListChecks />;
	}
};

const getActivityTranslationKey = (action: string, logMeta: any, userId: string, fields: CustomField[]): string => {
	if (action === "update" && logMeta) {
		const fields = Object.keys(logMeta);
		if (fields.length === 1) {
			return `activity:tasks.update-${fields[0].replace(/_/g, "-")}`;
		}
		return "activity:tasks.update";
	}

	if (action === "import" && logMeta?.project_id) {
		return "activity:tasks.import-with-project";
	}

	if (action === "set-assignee" && logMeta?.from && logMeta?.to) {
		return "activity:tasks.set-assignee-reassign";
	}

	if (action === "set-status" && logMeta?.to?.status_is_final) {
		return logMeta?.from ? "activity:tasks.set-status-closed" : "activity:tasks.set-status-initial-closed";
	}

	if (action === "set-status" && !logMeta?.from) {
		return "activity:tasks.set-status-initial";
	}

	if (action === "set-priority" && !logMeta?.from) {
		return "activity:tasks.set-priority-initial";
	}

	if (action === "set-field") {
		const field = fields.find((field) => field.field_id === logMeta?.field_id);

		// The values of a deleted field can no longer be told apart.
		if (!field) return "activity:tasks.set-field-unknown";

		// Unchecking a checkbox clears the field.
		if (field.field_type === "checkbox") {
			return logMeta.to ? "activity:tasks.set-field-checked" : "activity:tasks.set-field-unchecked";
		}

		if (getFieldValue(field, logMeta.to) === null) return "activity:tasks.set-field-remove";
		if (getFieldValue(field, logMeta.from) === null) return "activity:tasks.set-field-initial";
	}

	if (action === "add-collaborator" && logMeta?.comment_id) {
		return "activity:tasks.add-collaborator-mention";
	}

	if (action === "add-collaborator" && logMeta?.user_ids?.[0] === userId) {
		return "activity:tasks.add-collaborator-self";
	}

	if (action === "remove-collaborator" && logMeta?.user_ids?.[0] === userId) {
		return "activity:tasks.remove-collaborator-self";
	}

	if (action === "set-due" && !logMeta?.from?.task_due_start && !logMeta?.from?.task_due_end) {
		return "activity:tasks.set-due-to";
	}

	if (action === "set-due" && !logMeta?.to?.task_due_start && !logMeta?.to?.task_due_end) {
		return "activity:tasks.set-due-remove";
	}

	return `activity:tasks.${action}`;
};

const getActivityComponents = (action: string, logMeta: any, logUserId: string, fields: CustomField[]) => {
	const components: Record<string, React.ReactElement> = {
		user: (
			<strong>
				<UserDisplay userId={logUserId} />
			</strong>
		)
	};

	if (action === "update" && logMeta) {
		const fields = Object.keys(logMeta);
		if (fields.length > 1) {
			const fieldNames = fields.map(getFieldName);
			const fieldsText =
				fieldNames.length === 2 ? `${fieldNames[0]} and ${fieldNames[1]}` : `${fieldNames.slice(0, -1).join(", ")}, and ${fieldNames[fieldNames.length - 1]}`;
			components.fields = <span>{fieldsText}</span>;
		}
	}

	if ((action === "add-collaborator" || action === "remove-collaborator") && logMeta?.user_ids?.length > 0) {
		components.collaborator = (
			<strong>
				<UserDisplay userId={logMeta.user_ids[0]} />
			</strong>
		);
	}

	if (action === "set-assignee") {
		if (logMeta?.to) {
			components.assignee = (
				<strong>
					<UserDisplay userId={logMeta.to} />
				</strong>
			);
		}
		if (logMeta?.from) {
			components.from = (
				<strong>
					<UserDisplay userId={logMeta.from} />
				</strong>
			);
		}
		if (logMeta?.to) {
			components.to = (
				<strong>
					<UserDisplay userId={logMeta.to} />
				</strong>
			);
		}
	}

	if (action === "set-status") {
		if (logMeta?.from) {
			components.from = (
				<Badge size="sm" color={logMeta.from.status_color} icon={logMeta.from.status_icon}>
					{logMeta.from.status_name}
				</Badge>
			);
		}
		if (logMeta?.to) {
			components.to = (
				<Badge size="sm" color={logMeta.to.status_color} icon={logMeta.to.status_icon}>
					{logMeta.to.status_name}
				</Badge>
			);
		}
	}

	if (action === "set-priority") {
		if (logMeta?.from) {
			components.from = (
				<Badge size="sm" color={logMeta.from.priority_color} icon={logMeta.from.priority_icon ?? undefined}>
					{logMeta.from.priority_name}
				</Badge>
			);
		}
		if (logMeta?.to) {
			components.to = (
				<Badge size="sm" color={logMeta.to.priority_color} icon={logMeta.to.priority_icon ?? undefined}>
					{logMeta.to.priority_name}
				</Badge>
			);
		}
	}

	if (action === "set-field") {
		const field = fields.find((field) => field.field_id === logMeta?.field_id);
		const from = field ? getFieldValue(field, logMeta.from) : null;
		const to = field ? getFieldValue(field, logMeta.to) : null;

		// The name the field has now, the logged one once it is deleted.
		components.field = <strong>{field?.field_name ?? logMeta?.field_name}</strong>;
		if (from) components.from = from;
		if (to) components.to = to;
	}

	if (action === "set-due") {
		if (logMeta?.from?.task_due_start || logMeta?.from?.task_due_end) {
			components.from = (
				<Badge size="sm" variant="gray">
					{formatDueDate(logMeta.from?.task_due_start, logMeta.from?.task_due_end)}
				</Badge>
			);
		}
		if (logMeta?.to?.task_due_start || logMeta?.to?.task_due_end) {
			components.to = (
				<Badge size="sm" variant="gray">
					{formatDueDate(logMeta.to?.task_due_start, logMeta.to?.task_due_end)}
				</Badge>
			);
		}
	}

	if (action === "section-move") {
		if (logMeta?.from?.section_name) {
			components.from = (
				<Badge size="sm" color={logMeta.from?.section_color}>
					{logMeta.from.section_name}
				</Badge>
			);
		}
		if (logMeta?.to?.section_name) {
			components.to = (
				<Badge size="sm" color={logMeta.to?.section_color}>
					{logMeta.to.section_name}
				</Badge>
			);
		}
	}

	return components;
};

export const TaskSheetActivity: React.FC = () => {
	const auth = useAuth();
	const { task, associatedId, permissions, activity, hasMoreActivity, isFetchingMoreActivity, fetchMoreActivity } = useTaskSheet();
	const projectId = (task?.task_association_type === "task" ? task.inherited_associated_id : task?.task_association_associated_id) ?? undefined;
	const loadMoreRef = useIntersectionObserver({
		onIntersect: hasMoreActivity && !isFetchingMoreActivity ? fetchMoreActivity : undefined
	});

	const { data: fields = [] } = useQuery({
		queryKey: ["project-custom-fields", projectId],
		queryFn: async () => (await fetch<CustomField>({ method: "GET", url: `/projects/${projectId}/fields` }, auth, { showToastOnError: false })) ?? [],
		enabled: !!projectId && permissions.readFields
	});

	const formattedActivity = useMemo(() => {
		return activity?.map((item) => {
			const date = item.log_date ? new Date(item.log_date) : null;
			const timestamp = date ? formatDistanceToNow(date, { addSuffix: true }) : undefined;

			return {
				...item,
				timestamp
			};
		});
	}, [activity]);

	if (!activity) return null;

	return (
		<>
			<Activity className="py-4">
				{formattedActivity?.map((item) => {
					const translationKey = getActivityTranslationKey(item.log_action, item.log_meta, item.log_user_id, fields);
					const components = getActivityComponents(item.log_action, item.log_meta, item.log_user_id, fields);

					if (typeof item?.log_meta?.associated_id === "string" && item.log_meta.associated_id !== associatedId) return null;

					return (
						<ActivityItem
							key={item.log_id}
							title={<Trans i18nKey={translationKey} components={components} />}
							icon={item.log_action === "set-status" && item.log_meta?.to?.status_is_final ? <CircleCheck /> : getActivityIcon(item.log_action)}
							timestamp={item.timestamp}
						/>
					);
				})}
			</Activity>

			{hasMoreActivity && (
				<div ref={loadMoreRef} className="mt-10 flex h-14 items-center justify-center">
					<Loader />
				</div>
			)}
		</>
	);
};
