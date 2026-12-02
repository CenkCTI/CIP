import "server-only";
import type { z } from "zod";
import { nodeConfig } from "./config";
import { NodeClientError, safeRetryAfter } from "./errors";

const RETRY_STATUS = new Set([502, 503, 504]);

function networkFailureKind(error: unknown): "DNS" | "TLS" | "TIMEOUT" | "CONNECTION" | "OTHER" {
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) return "TIMEOUT";
  const cause = error instanceof Error ? error.cause : undefined;
  const code = cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string"
    ? cause.code
    : "";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "DNS";
  if (code === "UND_ERR_CONNECT_TIMEOUT" || code === "ETIMEDOUT") return "TIMEOUT";
  if (code.startsWith("ERR_TLS_") || code.startsWith("ERR_SSL_") ||
      code === "CERT_HAS_EXPIRED" || code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE" ||
      code === "DEPTH_ZERO_SELF_SIGNED_CERT") return "TLS";
  if (["ECONNREFUSED", "ECONNRESET", "EHOSTUNREACH", "ENETUNREACH", "UND_ERR_SOCKET"].includes(code)) return "CONNECTION";
  return "OTHER";
}


export async function nodeGet<T>(path: string, schema: z.ZodType<T>, options: { revalidate?: number; timeoutMs?: number; fetchImpl?: typeof fetch } = {}): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//")) throw new NodeClientError("INVALID_REQUEST", "Node request path is invalid.");
  let config;
  try { config = nodeConfig(); } catch { throw new NodeClientError("NOT_CONFIGURED", "BAYKUSH Intelligence Node is not configured."); }
  if (options.timeoutMs !== undefined &&
      (!Number.isInteger(options.timeoutMs) || options.timeoutMs < 1000 || options.timeoutMs > 30000)) {
    throw new NodeClientError("INVALID_REQUEST", "Node request timeout must be between 1000 and 30000 ms.");
  }
  const timeoutMs = options.timeoutMs ?? config.timeoutMs;
  const fetchImpl = options.fetchImpl ?? fetch;
  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(`${config.baseUrl}${path}`, {
        method: "GET",
        headers: { authorization: `Bearer ${config.token}`, "x-baykush-client": "CITEM", accept: "application/json" },
        signal: controller.signal,
        next: { revalidate: options.revalidate ?? 60 },
      });
      if (RETRY_STATUS.has(response.status) && attempt === 0) continue;
      const json = await response.json().catch(() => null);
      if (!response.ok) {
        const remote = json && typeof json === "object" && "error" in json ? (json as { error?: { code?: string } }).error?.code : null;
        if (response.status === 401) throw new NodeClientError("UNAUTHORIZED", "Node authentication failed.", 401);
        if (response.status === 403) throw new NodeClientError("FORBIDDEN", "Node credential lacks the required read scope.", 403);
        if (response.status === 429) throw new NodeClientError("RATE_LIMITED", "Node request rate limit was reached.", 429, safeRetryAfter(response.headers.get("retry-after")));
        if (response.status === 400) throw new NodeClientError("INVALID_REQUEST", `Node rejected the bounded request (${remote ?? "INVALID_REQUEST"}).`, 400);
        if (response.status === 404) throw new NodeClientError("NOT_FOUND", "Node resource was not found.", 404);
        throw new NodeClientError("REMOTE_ERROR", "Node returned a controlled service error.", response.status);
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) throw new NodeClientError("INVALID_RESPONSE", "Node returned an invalid v1 response.");
      return parsed.data;
    } catch (error) {
      if (error instanceof NodeClientError) throw error;
      if (attempt === 1) throw new NodeClientError("UNAVAILABLE", "BAYKUSH Intelligence Node is unavailable.", null, null, networkFailureKind(error));
    } finally { clearTimeout(timer); }
  }
  throw new NodeClientError("UNAVAILABLE", "BAYKUSH Intelligence Node is unavailable.");
}
