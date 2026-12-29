import { NextResponse } from "next/server";
import { runExercise } from "./runner";

export const maxDuration = 45;

export const runtime = "nodejs";

const MAX_CODE_LENGTH = 20_000;
const MAX_BODY_BYTES = 128 * 1024;
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_PER_WINDOW = 20;
const MAX_RATE_LIMIT_BUCKETS = 1_000;
const OVERFLOW_CLIENT_ID = "\u0000overflow";
const requestCounts = new Map<string, { count: number; resetAt: number }>();
let lastBucketCleanupAt = 0;

type SupportedLanguage = "python" | "csharp" | "sql";

async function readBoundedBody(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

function allowExecution(request: Request): boolean {
  const forwardedFor = process.env.TRUST_PROXY === "true" ? request.headers.get("x-forwarded-for") : null;
  const forwardedClientId = forwardedFor?.split(",").at(-1)?.trim();
  let clientId = forwardedClientId && forwardedClientId.length <= 128 ? forwardedClientId : "unknown";
  const now = Date.now();
  let current = requestCounts.get(clientId);

  if (!current && requestCounts.size >= MAX_RATE_LIMIT_BUCKETS - 1) {
    if (now - lastBucketCleanupAt >= RATE_WINDOW_MS) {
      for (const [key, bucket] of requestCounts) {
        if (bucket.resetAt <= now) requestCounts.delete(key);
      }
      lastBucketCleanupAt = now;
    }

    if (requestCounts.size >= MAX_RATE_LIMIT_BUCKETS - 1) {
      clientId = OVERFLOW_CLIENT_ID;
      current = requestCounts.get(clientId);
    }
  }

  if (!current || current.resetAt <= now) {
    requestCounts.set(clientId, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }

  if (current.count >= RATE_LIMIT_PER_WINDOW) return false;
  current.count += 1;
  return true;
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ success: false, error: "Code ist auf 20.000 Zeichen begrenzt." }, { status: 413 });
  }

  const body = await readBoundedBody(request, MAX_BODY_BYTES).catch(() => null);
  if (body === null) {
    return NextResponse.json({ success: false, error: "Code ist auf 20.000 Zeichen begrenzt." }, { status: 413 });
  }

  const payload = await Promise.resolve().then(() => JSON.parse(body || "null")).catch(() => null) as
    { language?: unknown; code?: unknown } | null;
  if (!payload || (payload.language !== "python" && payload.language !== "csharp" && payload.language !== "sql")) {
    return NextResponse.json({ success: false, error: "Diese Sprache wird nicht unterstützt." }, { status: 400 });
  }

  const language: SupportedLanguage = payload.language;
  if (typeof payload.code !== "string" || !payload.code.trim()) {
    return NextResponse.json({ success: false, error: "Der Code darf nicht leer sein." }, { status: 400 });
  }
  if (payload.code.length > MAX_CODE_LENGTH) {
    return NextResponse.json({ success: false, error: "Code ist auf 20.000 Zeichen begrenzt." }, { status: 413 });
  }
  if (!allowExecution(request)) {
    return NextResponse.json(
      { success: false, error: "Zu viele Ausführungen. Bitte warte eine Minute und versuche es erneut." },
      { status: 429 },
    );
  }

  if (process.env.VERCEL) {
    const snapshot = process.env.DEVFORGE_RUNNER_SNAPSHOT;
    if (!snapshot) {
      return NextResponse.json({ success: false, error: "The isolated runner is unavailable." }, { status: 503 });
    }
    try {
      return NextResponse.json(await runExercise(snapshot, payload.code, language));
    } catch (error) {
      console.error("Sandbox execution failed", error instanceof Error ? error.name : "unknown");
      return NextResponse.json({ success: false, error: "The isolated runner is unavailable." }, { status: 503 });
    }
  }

  const backendUrl = (process.env.BACKEND_URL ?? "http://127.0.0.1:5298").replace(/\/$/, "");
  try {
    const response = await fetch(`${backendUrl}/api/v1/execute/${language}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: payload.code }),
      cache: "no-store",
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(32_000)]),
    });
    const result = await response.json().catch(() => null);
    if (!result || typeof result.success !== "boolean") {
      return NextResponse.json({
        success: false,
        error: response.status === 429 ? "Too many active executions. Please try again shortly." : "The execution service is unavailable.",
      }, { status: response.status === 429 ? 429 : 502 });
    }
    return NextResponse.json(result, { status: response.status });
  } catch {
    return NextResponse.json({ success: false, error: "The execution service is unavailable or timed out." }, { status: 503 });
  }
}
