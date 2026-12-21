// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { IconName } from "lucide-react/dynamic";
import { TaskGrouping } from "@/lib/common/tasks/groups";
import { TaskFilterEntry, TaskOrdering } from "@/components/tasks/query";
import { TaskListColumn } from "@/components/tasks/task-list";

export type Role = {
	role_id: string;
	role_name: string;
	role_association_type: "project" | "task" | null;
	role_associated_id: string | null;
	project_name: string | null;
	project_icon: IconName | null;
	project_color: string | null;
};

export type Project = {
	project_id: string;
	project_status: string;
	project_name: string;
	project_description: string;
	project_description_title: string | null;
	project_created: string;
	project_color: string;
	project_visibility: 0 | 1;
	project_icon: IconName;
	project_archived: string | null;
	project_trashed: string | null;
	storage_stat_total_size: number | null;
	pages?: ProjectPage[];
};

export type Template = {
	template_id: string;
	template_name: string;
	template_type: "project";
	template_description: string | null;
	template_icon: IconName | null;
	template_color: string | null;
	template_visibility: 0 | 1;
	template_user_id: string | null;
	template_created: string;
};

/** A template that ships with the server. Its id is a name, not a UUID, and it can't be changed. */
export type CoreTemplate = Pick<Template, "template_id" | "template_name" | "template_description" | "template_icon" | "template_color">;

export type PageType = "task-board" | "task-list" | "files" | "project-overview" | "planner" | "notepad";

export type TaskPageMeta = {
	grouping: TaskGrouping;
	ordering: TaskOrdering[];
	filtering: TaskFilterEntry[];
	collapsed: string[];
	columns: TaskListColumn[];
};

export type ProjectPage = {
	page_id: string;
	page_title: string;
	page_icon: IconName | null;
	page_type: PageType;
	page_meta: TaskPageMeta | null;
	page_order_key: string;
};

export type Client = {
	client_id: string;
	client_name: string;
};

export type Status = {
	status_id: string;
	status_name: string;
	status_icon: IconName | undefined;
	status_color: string;
	status_type: "project" | "task";
	status_is_final: boolean;
	status_associated_id: string | null;
};

export type CustomFieldType = "text" | "url" | "number" | "date" | "checkbox" | "select" | "tags";

export type CustomFieldOption = {
	option_id: string;
	option_name: string;
	option_color: string | null;
	option_icon: IconName | null;
	option_order_key: string;
};

export type CustomFieldConfig = {
	range?: boolean;
	option_order?: "custom" | "alphabetical";
};

export type CustomField = {
	field_id: string;
	field_name: string;
	field_type: CustomFieldType;
	field_config: CustomFieldConfig | null;
	options: CustomFieldOption[];
};

export type Pin = {
	pin_id: number;
	pin_type: "project";
	pin_associated_id: string;
	pin_order_key: string;
};

export type Activity = {
	log_id: string;
	log_entity: "task" | "project";
	log_entity_id: string;
	log_action: string;
	log_meta: Record<string, any>;
	log_date: string;
	log_user_id: string;
};

export type User = {
	user_id: string;
	email: string;
	first_name: string;
	last_name: string;
	user_created: string;
	user_status: string;
	user_last_login: string | null;
	permissions: UserPermission[];
};

export type Me = User & {
	settings: UserSettings;
};

export type UserSettings = {
	"task-list-display-style"?: "sheet" | "boxed" | "open";
	"task-list-compact"?: boolean;
	"task-list-show-checkboxes"?: boolean;
	theme?: string;
	"theme-dark-chrome"?: boolean | null;
};

export type UserPermission = {
	permission: string;
	resource_id?: string;
	role_id?: string;
};

export type Task = {
	task_id: string;
	task_name: string;
	task_status?: number;
	task_description: string;
	task_due_start: string;
	task_due_end: string;
	task_closed: string | null;
	task_created?: string;
	/** A system actor for a task imported from the CLI, null for a task from before creators were stored. */
	task_creator_id?: string | null;

	task_association_order_key: string;
	task_association_associated_id?: string;
	task_association_type?: string;
	task_association_status?: string;
	/** Entity a subtask takes its statuses from, null when the task is not a subtask. */
	inherited_associated_id?: string | null;

	/** Custom field values keyed by field id, a field without a value is absent. */
	fields?: Record<string, unknown>;

	comment_count?: number;
	subtask_count?: number;
	parents?: Pick<Task, "task_id" | "task_name">[];
};

export type PlannerEvent = {
	event_id: string;
	event_name: string;
	event_description?: Record<string, any> | null;
	event_start: string;
	event_end: string;
	event_all_day?: boolean;
	event_disallow_overlap?: boolean;
	event_color?: string | null;
	event_created: string;
	event_resource_id?: string;
	event_resource_type: "task";

	// Task join
	task_id?: string | null;
	task_name?: string | null;
};

export type MediaVariant = "thumb" | "sm" | "md" | "lg" | "original";

export type File = {
	file_id: string;
	file_association_id: number;
	file_name: string;
	file_type: "checklist" | "upload" | "media" | "note";
	file_user_id: string;
	file_created: string;
	first_name?: string;
	last_name?: string;
	upload_hash: string | null;
	upload_mime_type: string | null;
	upload_size: number | null;
	upload_created: string | null;
	media_type: string | null;
	media_duration: number | null;
	media_size: number | null;
	urls: {
		// Image URLS
		[K in MediaVariant]?: string;
	} & {
		// Single File URL
		download?: string;
	};
	// Only returned when fetching a single file
	variants?: {
		[K in MediaVariant]?: { mime_type: string; width: number; height: number; size: number };
	};
	media_blurhash: string | null;
	note_size: number | null;
};

export type Organisation = {
	name: string | null;
	logo: { file_id: string; urls: File["urls"] } | null;
	logo_dark: { file_id: string; urls: File["urls"] } | null;
	favicon: { file_id: string; urls: File["urls"] } | null;
	default_theme: string | null;
	auth_photos: Pick<File, "file_id" | "file_name" | "urls" | "media_blurhash">[];
};

export type OrganisationBranding = Pick<Organisation, "name" | "logo" | "logo_dark" | "favicon" | "auth_photos">;

export type Note = {
	file_id: string;
	file_name: string;
	file_user_id: string;
	file_created: string;
	note_preview: string;
	note_size: number;
	note_content?: object | null;
};

export type Directory = {
	directory_id: string;
	directory_name: string;
	directory_created: string;
};
