"use client";

import { useCallback, useState } from "react";
import { CodeEditor, type Language } from "./code-editor";
import { Sandbox, type SandboxResult } from "./sandbox";
import { Play, RotateCcw, Lightbulb, CheckCircle2 } from "lucide-react";
import { checkOutput } from "@/lib/challenges";

const languages: Language[] = ["html", "css", "javascript", "csharp", "python", "sql"];
const labels: Record<Language, string> = { html: "HTML", css: "CSS", javascript: "JavaScript", csharp: "C#", python: "Python", sql: "SQL" };
type ServerLanguage = "csharp" | "python" | "sql";
const isServerLanguage = (language: Language): language is ServerLanguage =>
  language === "csharp" || language === "python" || language === "sql";

export interface PlaygroundProps {
  initialHtml?: string;
  initialCss?: string;
  initialJs?: string;
  initialCsharp?: string;
  initialPython?: string;
  initialSql?: string;
  defaultLanguage?: Language;
  solutionCode?: string;
  expectedOutput?: readonly string[];
  onPassed?: () => void;
}

export function Playground({
  initialHtml = "<h1>Playground</h1>",
  initialCss = "h1 { color: #3b82f6; }",
  initialJs = "console.log('Hello from JS');",
  initialCsharp = 'using System;\nConsole.WriteLine("Hello from C#");',
  initialPython = 'print("Hello from Python")',
  initialSql = "SELECT * FROM products;",
  defaultLanguage = "html",
  solutionCode = "",
  expectedOutput,
  onPassed,
}: PlaygroundProps) {
  const initial = { html: initialHtml, css: initialCss, javascript: initialJs, csharp: initialCsharp, python: initialPython, sql: initialSql };
  const [active, setActive] = useState<Language>(defaultLanguage);
  const [files, setFiles] = useState(initial);
  const [logs, setLogs] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [executionId, setExecutionId] = useState(0);
  const [executedJs, setExecutedJs] = useState("");
  const [assessment, setAssessment] = useState<"pass" | "fail" | null>(null);
  const [checking, setChecking] = useState(false);

  const finish = useCallback((success: boolean, output: string[], error?: string) => {
    setLogs(success ? output.length ? output : ["Execution finished without output."] : [error || "Execution failed.", ...output]);
    if (expectedOutput && active === defaultLanguage && (isServerLanguage(active) || checking)) {
      const passed = success && checkOutput(output, expectedOutput);
      setAssessment(passed ? "pass" : "fail");
      if (passed) onPassed?.();
    }
    setChecking(false);
  }, [expectedOutput, active, defaultLanguage, checking, onPassed]);

  const onSandboxResult = useCallback((result: SandboxResult) => {
    if (active !== "javascript" || !checking) return;
    const output = result.logs.map(value => Array.isArray(value) ? value.map(String).join(" ") : String(value));
    finish(result.success, output, result.error);
  }, [active, checking, finish]);

  async function run() {
    setAssessment(null);
    if (!isServerLanguage(active)) {
      setChecking(true);
      setExecutedJs(files.javascript);
      setExecutionId(id => id + 1);
      return;
    }
    setRunning(true);
    setLogs(["Starting isolated runner…"]);
    try {
      const response = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: active, code: files[active] }),
        signal: AbortSignal.timeout(35_000),
      });
      const data = await response.json();
      finish(response.ok && data.success === true, Array.isArray(data.logs) ? data.logs.map(String) : [], typeof data.error === "string" ? data.error : undefined);
    } catch {
      finish(false, [], "The isolated runner is unavailable or timed out. Please retry.");
    } finally {
      setRunning(false);
    }
  }

  function selectLanguage(language: Language) {
    setActive(language);
    setExecutedJs("");
    setChecking(false);
    setLogs([]);
    setAssessment(null);
  }

  function updateCode(value: string) {
    setFiles(previous => ({ ...previous, [active]: value }));
    setAssessment(null);
  }

  return (
    <section aria-label="Code playground" className="flex min-h-[540px] flex-col overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/40 p-3">
        <div className="flex flex-1 gap-1 overflow-x-auto" aria-label="Editor files">
          {languages.map(language => (
            <button key={language} type="button" disabled={running} aria-pressed={active === language}
              onClick={() => selectLanguage(language)}
              className={`min-h-10 whitespace-nowrap rounded-md px-3 text-sm font-semibold ${active === language ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
              {labels[language]}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={running} onClick={() => { updateCode(initial[active]); setExecutedJs(""); setChecking(false); setExecutionId(id => id + 1); setLogs([]); }} className="inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-sm"><RotateCcw size={14} /> Reset</button>
          {solutionCode && active === defaultLanguage && <button type="button" disabled={running} onClick={() => updateCode(solutionCode)} className="inline-flex min-h-10 items-center gap-1.5 rounded-md border px-3 text-sm text-primary"><Lightbulb size={14} /> Solution</button>}
          {(isServerLanguage(active) || active === "javascript") && <button type="button" disabled={running} onClick={() => void run()} className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50"><Play size={14} /> {running ? "Running…" : expectedOutput && active === defaultLanguage ? "Run & check" : "Run"}</button>}
        </div>
      </div>
      {assessment && <div role="status" className={`flex items-center gap-2 border-b p-3 text-sm font-medium ${assessment === "pass" ? "text-emerald-500" : "text-amber-500"}`}>
        {assessment === "pass" && <CheckCircle2 size={16} />}{assessment === "pass" ? "Passed: output matches the expected result." : "Not yet: compare your output with the task and try again."}
      </div>}
      <div className="grid flex-1 grid-cols-1 md:grid-cols-2">
        <div className="min-h-[260px] min-w-0 border-b md:border-b-0 md:border-r">
          <CodeEditor key={active} language={active} value={files[active]} editable={!running} onChange={updateCode} />
        </div>
        <div className="flex min-h-[260px] min-w-0 flex-col overflow-hidden">
          {isServerLanguage(active) ? (
            <><div className="border-b px-3 py-2 text-xs font-semibold">{active === "sql" ? "SQLite practice database · products, orders · resets every run" : "Isolated execution output"}</div>
            <pre role="status" aria-live="polite" className="min-h-48 flex-1 overflow-auto whitespace-pre-wrap break-words bg-slate-950 p-4 text-sm text-emerald-300">{logs.join("\n") || "Run your code to see the result."}</pre></>
          ) : (
            <><div className="min-h-48 flex-1"><Sandbox key={executionId} htmlContent={files.html} cssContent={files.css} jsContent={executedJs} executionId={executionId} onResult={onSandboxResult} /></div>
            {active === "javascript" && <pre role="status" className="max-h-36 overflow-auto whitespace-pre-wrap break-words border-t bg-slate-950 p-3 text-xs text-emerald-300">{logs.join("\n") || "JavaScript console ready."}</pre>}</>
          )}
        </div>
      </div>
    </section>
  );
}
