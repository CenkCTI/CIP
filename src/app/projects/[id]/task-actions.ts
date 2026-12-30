"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { taskInputSchema, taskLinkSchema, linkColumns } from "@/lib/workspace/task-workspace";

type State = { error?: string; success?: string; id?: string };
const uuid = z.string().uuid();
async function owned(projectId: string) {
  const { supabase, user } = await requireUser();
  if (!uuid.safeParse(projectId).success) throw new Error("Invalid project");
  const { data } = await supabase.from("projects").select("id").eq("id", projectId).eq("owner_id", user.id).maybeSingle();
  if (!data) throw new Error("Project not found");
  return { supabase, user };
}
function refresh(projectId: string) {
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/${projectId}/notes`);
}
export async function saveResearchTask(projectId: string, taskId: string | null, _state: State, fd: FormData): Promise<State> {
  const { supabase, user } = await owned(projectId);
  if (taskId !== null && !uuid.safeParse(taskId).success) return { error: "Invalid task" };
  let subtasks: unknown;
  try { subtasks = JSON.parse(String(fd.get("subtasks") ?? "[]")); } catch { return { error: "Invalid checklist" }; }
  const parsed = taskInputSchema.safeParse({ ...Object.fromEntries(fd), subtasks });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid task" };
  const payload = { ...parsed.data };
  const result = taskId
    ? await supabase.from("project_tasks").update(payload).eq("project_id", projectId).eq("id", taskId).select("id").single()
    : await supabase.from("project_tasks").insert({ ...payload, project_id: projectId, assigned_user_id: user.id }).select("id").single();
  if (result.error || !result.data) return { error: result.error?.message ?? "Task not found" };
  refresh(projectId);
  return { success: "Task saved", id: result.data.id };
}
export async function changeTaskStatus(projectId: string, taskId: string, _state: State, fd: FormData): Promise<State> {
  const { supabase } = await owned(projectId);
  const status = taskInputSchema.shape.status.safeParse(fd.get("status"));
  if (!status.success || !uuid.safeParse(taskId).success) return { error: "Invalid status or task" };
  const { error, data } = await supabase.from("project_tasks").update({ status: status.data }).eq("project_id", projectId).eq("id", taskId).select("id").single();
  if (error || !data) return { error: error?.message ?? "Task not found" };
  refresh(projectId); return { success: "Status updated" };
}
export async function removeResearchTask(projectId: string, taskId: string, _state: State, fd: FormData): Promise<State> {
  const { supabase } = await owned(projectId);
  if (!uuid.safeParse(taskId).success || fd.get("confirm") !== "yes") return { error: "Confirm task deletion" };
  const { error, data } = await supabase.from("project_tasks").delete().eq("project_id", projectId).eq("id", taskId).select("id").single();
  if (error || !data) return { error: error?.message ?? "Task not found" };
  refresh(projectId); return { success: "Task deleted" };
}
export async function addResearchLink(projectId: string, taskId: string, _state: State, fd: FormData): Promise<State> {
  const { supabase } = await owned(projectId);
  const parsed = taskLinkSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success || !uuid.safeParse(taskId).success) return { error: "Select a valid research record" };
  const { error } = await supabase.from("project_task_links").insert({ project_id: projectId, task_id: taskId, [linkColumns[parsed.data.kind]]: parsed.data.target });
  if (error) return { error: error.code === "23505" ? "Already linked" : "Unable to link this research record" };
  refresh(projectId); return { success: "Research linked" };
}
export async function removeResearchLink(projectId: string, taskId: string, linkId: string, _state: State): Promise<State> {
  const { supabase } = await owned(projectId);
  if (!uuid.safeParse(taskId).success || !uuid.safeParse(linkId).success) return { error: "Invalid link" };
  const { error, data } = await supabase.from("project_task_links").delete().eq("project_id", projectId).eq("task_id", taskId).eq("id", linkId).select("id").single();
  if (error || !data) return { error: "Unable to remove link" };
  refresh(projectId); return { success: "Link removed" };
}
