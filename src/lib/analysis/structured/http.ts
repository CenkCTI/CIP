import "server-only";
import { requireJson, validateOrigin } from "@/lib/ai/byok/security";

export const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export function analysisError(error: string, status: number) {
  return Response.json({ error }, { status, headers: privateHeaders });
}

export async function readAnalysisBody(request: Request) {
  try { requireJson(request); validateOrigin(request); }
  catch { return { error: analysisError("Request origin or content type not allowed.", 403) }; }
  const reader = request.body?.getReader();
  if (!reader) return { error: analysisError("Invalid request.", 400) };
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let body = "";
  try {
    for (;;) {
      const result = await reader.read();
      if (result.done) return { data: JSON.parse(body + decoder.decode()) as unknown };
      bytes += result.value.byteLength;
      if (bytes > 24_000) {
        void reader.cancel().catch(() => {});
        return { error: analysisError("Request too large.", 413) };
      }
      body += decoder.decode(result.value, { stream: true });
    }
  } catch { return { error: analysisError("Invalid request.", 400) }; }
  finally { reader.releaseLock(); }
}

export function analysisDbError(code: string | undefined) {
  if (code === "42501") return analysisError("Analytical record or referenced material unavailable.", 404);
  if (code === "40001") return analysisError("The session or dependency changed. Reload and reconcile before saving.", 409);
  if (code === "23505") return analysisError("That record is already linked or the request conflicts with an existing save.", 409);
  if (code === "22023" || code === "23514" || code === "22P02") return analysisError("Invalid analytical assessment or relationship.", 400);
  return analysisError("Analytical storage unavailable.", 503);
}
