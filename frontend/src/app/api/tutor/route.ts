import { NextResponse } from "next/server";

export const runtime = "nodejs";
let resetAt = 0;
let calls = 0;
const MAX_PER_HOUR = 20;

export async function POST(request: Request) {
  // The public tutor is opt-in so deployment cannot accidentally incur API costs.
  const key = process.env.TUTOR_API_KEY;
  const model = process.env.TUTOR_MODEL;
  if (process.env.TUTOR_ENABLED !== "true" || !key || !model) {
    return NextResponse.json({ error: "AI tutor is not configured. Use the built-in exercise hints instead." }, { status: 503 });
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "JSON is required." }, { status: 415 });
  }
  const origin = request.headers.get("origin");
  const allowedOrigin = process.env.TUTOR_ALLOWED_ORIGIN;
  if (!allowedOrigin || origin !== allowedOrigin) {
    return NextResponse.json({ error: "Request origin is not allowed." }, { status: 403 });
  }
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ error: "Missing question." }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 8192) {
        await reader.cancel();
        return NextResponse.json({ error: "Question is too large." }, { status: 413 });
      }
      chunks.push(value);
    }
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  } finally { reader.releaseLock(); }
  let question: unknown;
  try { question = JSON.parse(Buffer.concat(chunks).toString("utf-8")).question; }
  catch { return NextResponse.json({ error: "Invalid JSON." }, { status: 400 }); }
  if (typeof question !== "string" || !question.trim() || question.length > 1500) {
    return NextResponse.json({ error: "Enter a question up to 1,500 characters." }, { status: 400 });
  }
  const now = Date.now();
  if (now >= resetAt) { resetAt = now + 3600000; calls = 0; }
  if (calls >= MAX_PER_HOUR) return NextResponse.json({ error: "Tutor capacity reached. Try again later." }, { status: 429 });
  calls++;
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: "You are a beginner programming tutor. Explain concepts, ask guiding questions and give a small hint before a solution. Do not claim you executed code. Never request credentials or personal details. Answer in the learner's language." },
          { role: "user", content: question },
        ],
        max_completion_tokens: 350,
        store: false,
      }),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ error: "AI tutor is temporarily unavailable." }, { status: 503 });
    const result = await response.json();
    const answer = result.choices?.[0]?.message?.content;
    if (typeof answer !== "string") return NextResponse.json({ error: "No tutor answer received." }, { status: 502 });
    return NextResponse.json({ answer: answer.slice(0, 5000) });
  } catch {
    return NextResponse.json({ error: "AI tutor is temporarily unavailable." }, { status: 503 });
  }
}
