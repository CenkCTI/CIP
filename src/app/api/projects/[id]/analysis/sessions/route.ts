import { requireOwnedProject } from "@/lib/projects/ownership";
import { analysisDbError, analysisError, privateHeaders, readAnalysisBody } from "@/lib/analysis/structured/http";
import { saveSchema } from "@/lib/analysis/structured/schema";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const decoded = await readAnalysisBody(request);
  if (decoded.error) return decoded.error;
  const parsed = saveSchema.safeParse(decoded.data);
  if (!parsed.success) return analysisError(parsed.error.issues[0]?.message ?? "Invalid analytical change.", 400);
  const { id } = await params;
  const context = await requireOwnedProject(id).catch(() => null);
  if (!context) return analysisError("Investigation not found.", 404);
  const { change, sessionId, expected, requestId } = parsed.data;
  const saved = await context.supabase.rpc("structured_save_v1", {
    p_project: context.projectId, p_session: sessionId, p_expected: expected,
    p_request: requestId, p_change: change,
  }).single();
  if (saved.error || !saved.data) return analysisDbError(saved.error?.code);
  return Response.json(saved.data, { headers: privateHeaders });
}
