"use client";

import { useState } from "react";

export function AiTutor() {
  const [question, setQuestion] = useState("");
  const [consent, setConsent] = useState(false);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  async function ask() {
    if (!question.trim() || !consent || busy) return;
    setBusy(true);
    setReply("");
    try {
      const response = await fetch("/api/tutor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }), signal: AbortSignal.timeout(20000) });
      const data = await response.json();
      setReply(response.ok ? data.answer : data.error || "Tutor unavailable.");
    } catch { setReply("Tutor unavailable. Try the exercise hints instead."); }
    finally { setBusy(false); }
  }
  return <details className="rounded-xl border bg-card p-4">
    <summary className="cursor-pointer font-semibold">Ask the optional AI tutor</summary>
    <p className="my-2 text-sm text-muted-foreground">If enabled by the operator, your question is sent to an external AI provider. Never include secrets or personal information. Tutor answers may be incorrect.</p>
    <form className="space-y-3" onSubmit={event => { event.preventDefault(); void ask(); }}>
      <label className="block text-sm">Programming question<textarea maxLength={1500} value={question} onChange={event => setQuestion(event.target.value)} className="mt-1 min-h-24 w-full rounded-lg border bg-background p-3" placeholder="Why does my loop stop early?" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} /> I agree to send this question to the AI provider.</label>
      <button type="submit" disabled={busy || !consent || !question.trim()} className="rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50">{busy ? "Thinking…" : "Ask tutor"}</button>
    </form>
    {reply && <p role="status" className="mt-3 whitespace-pre-wrap rounded-lg border p-3 text-sm">{reply}</p>}
  </details>;
}
