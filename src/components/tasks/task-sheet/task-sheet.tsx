// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useAuth } from "@auth";
import { sendServerRequest } from "@fetch";
import { Fragment, useState } from "react";
import { ChevronRight, LockKeyhole, LogOut, UserPlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { TaskSheetFiles } from "./task-sheet-files";
import { TaskSheetHeader } from "./task-sheet-header";
import { TaskSheetDetails } from "./task-sheet-details";
import { TaskSheetCollaborators } from "./task-sheet-collaborators";
import { useGlobalDialog } from "@/context/dialog";
import { UserSelect } from "@/components/ui/user-select";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { TaskSheetActivity } from "./task-sheet-activity";
import Editor from "@/components/editor";
import { TaskSheetComments } from "./task-sheet-comments";
import { TaskSheetSubtasks } from "./task-sheet-subtasks";
import { cn } from "@/lib/common/utils";
import { TaskSheetProvider, useTaskSheet } from "./context";

export const TaskSheet = () => {
	return (
		<TaskSheetProvider>
			<TaskSheetView />
		</TaskSheetProvider>
	);
};

const TaskSheetView = () => {
	const auth = useAuth();
	const { t } = useTranslation(["task", "common"]);
	const { setTaskSheet, taskSheet } = useGlobalDialog();
	const { taskId, task, error, collaborators, assignee, isCollaborator, isDirectCollaborator, permissions, updateTask, addTaskCollaborator, removeTaskCollaborator } =
		useTaskSheet();

	const [scrolled, setScrolled] = useState(false);

	return (
		<Sheet
			onOpenChange={() =>
				setTaskSheet((ts) => {
					return {
						...ts,
						open: !taskSheet["open"]
					};
				})
			}
			open={taskSheet["open"]}
		>
			<SheetContent
				hasCloseIcon={false}
				aria-describedby={undefined}
				side={taskSheet.expanded ? "center" : "right"}
				containerClassName={cn(taskSheet.expanded && "sm:p-3")}
				className={cn("relative overflow-hidden", taskSheet.expanded && "mx-auto h-[82dvh] max-h-208 max-w-6xl")}
			>
				{error?.error === "insufficient-permissions" && (
					<div className="bg-background/50 absolute top-12 right-0 bottom-0 left-0 z-50 flex flex-col items-center justify-center gap-2 p-6 text-center backdrop-blur">
						<div className="bg-muted mb-2 flex size-12 items-center justify-center rounded-full">
							<LockKeyhole className="text-muted-foreground size-6" />
						</div>

						<p className="text-xl font-semibold">{t("tasks:no-access.title")}</p>
						<p className="text-muted-foreground max-w-sm text-sm">{t("tasks:no-access.description")}</p>
					</div>
				)}

				<SheetHeader className="border-b py-2">
					<TaskSheetHeader />
				</SheetHeader>

				<div className={cn("flex min-h-0 flex-1", taskSheet.expanded ? "flex-col lg:flex-row" : "flex-col")}>
					<div className="flex min-h-0 min-w-0 flex-1 flex-col">
						<div className={cn("px-6 pt-6 pb-4 transition-all", scrolled && "border-b pt-1 pb-1")}>
							{!!task?.parents?.length && (
								<div className="text-foreground-muted mb-1 flex items-center gap-1 text-xs">
									{task.parents.map((parent, i) => (
										<Fragment key={parent.task_id}>
											<Button
												variant="ghost-muted"
												size="xs"
												className="-ms-2 min-w-0"
												contentClassName="block truncate"
												onClick={() => setTaskSheet((ts) => ({ ...ts, taskId: parent.task_id, associatedId: undefined, associationType: undefined }))}
											>
												{parent.task_name}
											</Button>

											{i + 1 !== task.parents?.length && <ChevronRight className="size-3 shrink-0" />}
										</Fragment>
									))}
								</div>
							)}

							<SheetTitle
								key={task?.task_name}
								onKeyDown={
									permissions.update
										? (e) => {
												if (e.key === "Enter") {
													e.preventDefault();
													e.currentTarget.blur();
												} else if (e.key === "Escape") {
													// Keeps the sheet open, it closes on an Escape that reaches the document.
													e.stopPropagation();
													e.preventDefault();
													e.currentTarget.textContent = task?.task_name ?? null;
													e.currentTarget.blur();
												}
											}
										: undefined
								}
								onBlur={
									permissions.update
										? (e) => {
												const title = e.currentTarget.textContent?.trim();

												if (!title || title === task?.task_name) {
													e.currentTarget.textContent = task?.task_name ?? null;
													return;
												}

												updateTask("task_name", title);
											}
										: undefined
								}
								contentEditable={!!task && permissions.update}
								suppressContentEditableWarning
								className={cn(
									"-mx-1.5 origin-left rounded px-1.5 text-2xl transition-transform outline-none",
									permissions.update && "focus:ring-primary/20 cursor-text focus:ring-2",
									scrolled && "scale-75"
								)}
							>
								{task?.task_name}
							</SheetTitle>
						</div>

						<div onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 0)} className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
							<div className={cn("flex flex-col gap-6 px-6 pt-4 pb-4", taskSheet.expanded && "mx-auto w-full max-w-5xl")}>
								{!taskSheet.expanded && <TaskSheetDetails />}

								{(permissions.update || !!task?.task_description) && (
									<div data-slot="sheet-description" className="flex flex-col gap-2">
										<label htmlFor="description">{t("common:description")}</label>

										<Editor
											key={`${taskId}-${!!task?.task_description}`}
											initialContent={task?.task_description}
											placeholder={permissions.update ? "tasks:description-placeholder" : ""}
											tools={permissions.createFiles ? ["history", "blockTypes", "styles", "lists", "images"] : ["history", "blockTypes", "styles", "lists"]}
											focusMode="compact"
											readOnly={!permissions.update}
											saveOnBlur
											className="max-h-90 overflow-y-auto"
											compactClassName={!permissions.update ? "border-transparent" : undefined}
											inputClassName="bg-background-surface/50"
											onChange={permissions.update ? (v) => updateTask("task_description", JSON.stringify(v)) : undefined}
											uploadImage={
												permissions.update && permissions.createFiles
													? async (file) => {
															if (!taskId) return null;

															const formData = new FormData();
															formData.set("meta", JSON.stringify({ associated_id: taskId, association_type: "task" }));
															formData.append("files", file);

															const result = await sendServerRequest<{ file_ids: string[] }, [], FormData>(
																{ method: "POST", url: "/files/upload", body: formData },
																auth
															);

															return result.match(
																(response) => response.data?.[0]?.file_ids?.[0] ?? null,
																(err) => {
																	console.error(err);
																	toast.error(err.message);
																	return null;
																}
															);
														}
													: undefined
											}
										/>
									</div>
								)}

								<TaskSheetSubtasks key={taskId} />
							</div>

							<Tabs defaultValue="comments" className={cn("min-h-75 flex-1", taskSheet.expanded && "mx-auto w-full max-w-5xl")}>
								<div className="bg-background sticky top-0 z-10 -ms-2.5 border-b px-6">
									<TabsList variant="line">
										<TabsTrigger value="comments">{t("common:comments")}</TabsTrigger>
										<TabsTrigger value="activity">{t("common:activity")}</TabsTrigger>
										<TabsTrigger value="files">{t("common:files")}</TabsTrigger>
									</TabsList>
								</div>

								<TabsContent value="comments" className="flex min-h-0 flex-1 flex-col">
									<TaskSheetComments />
								</TabsContent>

								<TabsContent value="activity" className="min-h-0 flex-1 px-6">
									<TaskSheetActivity />
								</TabsContent>

								<TabsContent value="files" className="min-h-0 flex-1 px-6 py-4 pt-2">
									<TaskSheetFiles />
								</TabsContent>
							</Tabs>
						</div>

						{!taskSheet.expanded && (permissions.update || !!collaborators?.length) && (
							<div className="flex items-center gap-2 border-t px-6 py-2">
								<p className="text-sm">{t("common:collaborators")}: </p>
								<TaskSheetCollaborators />

								{permissions.update && (
									<>
										<UserSelect tooltipText="tasks:add-collaborator" onChange={(user_id) => addTaskCollaborator(user_id)}>
											<Avatar className="h-8 w-8 cursor-pointer border border-dashed text-xs">
												<AvatarFallback className="bg-background-surface/20">
													<UserPlus size={14} />
												</AvatarFallback>
											</Avatar>
										</UserSelect>

										{!isCollaborator && (
											<Button
												onClick={() => addTaskCollaborator(auth.activeSession?.user_id!)}
												size="sm"
												variant="ghost"
												icon="handshake"
												className="ml-auto"
											>
												{t("tasks:collaborate")}
											</Button>
										)}

										{isDirectCollaborator && assignee?.user_id !== auth.activeSession?.user_id && (
											<Button
												onClick={() => removeTaskCollaborator(auth.activeSession?.user_id!)}
												size="sm"
												variant="ghost-muted"
												icon={LogOut}
												className="ml-auto"
											>
												{t("tasks:leave-task")}
											</Button>
										)}
									</>
								)}
							</div>
						)}
					</div>

					{taskSheet.expanded && (
						<aside className="bg-background-surface/20 flex flex-col gap-6 border-t lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-t-0 lg:border-l">
							<div className="px-6 py-4">
								<TaskSheetDetails />
							</div>

							{(permissions.update || !!collaborators?.length) && (
								<div className="mt-auto flex flex-col gap-1 border-t px-6 py-2">
									<p className="text-muted-foreground text-sm">{t("common:collaborators")}</p>

									<div className="flex items-center gap-2">
										<TaskSheetCollaborators />

										{permissions.update && (
											<UserSelect tooltipText="tasks:add-collaborator" onChange={(user_id) => addTaskCollaborator(user_id)}>
												<Avatar className="h-8 w-8 cursor-pointer border border-dashed text-xs">
													<AvatarFallback className="bg-background-surface/20">
														<UserPlus size={14} />
													</AvatarFallback>
												</Avatar>
											</UserSelect>
										)}
									</div>

									{permissions.update && !isCollaborator && (
										<Button onClick={() => addTaskCollaborator(auth.activeSession?.user_id!)} size="sm" variant="outline" icon="handshake">
											{t("tasks:collaborate")}
										</Button>
									)}

									{permissions.update && isDirectCollaborator && assignee?.user_id !== auth.activeSession?.user_id && (
										<Button onClick={() => removeTaskCollaborator(auth.activeSession?.user_id!)} size="sm" variant="outline" icon={LogOut}>
											{t("tasks:leave-task")}
										</Button>
									)}
								</div>
							)}
						</aside>
					)}
				</div>
			</SheetContent>
		</Sheet>
	);
};
