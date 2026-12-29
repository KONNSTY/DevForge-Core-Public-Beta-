"use client";

import { useState } from "react";
import { challenges } from "@/lib/challenges";
import { AiTutor } from "@/components/ai-tutor";
import { Playground } from "@/components/playground";

export default function LabPage() {
  const [selected, setSelected] = useState(challenges[0].id);
  const exercise = challenges.find(item => item.id === selected) ?? challenges[0];
  const [passed, setPassed] = useState<string[]>([]);
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
      <h1 className="text-3xl font-bold">Practice lab</h1>
      <p className="text-muted-foreground">Try a practical exercise, run your code, and compare its output with the expected result. These checks are practice feedback, not a secure exam.</p>
      <div className="grid gap-4 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Practice exercises" className="space-y-2">
          {challenges.map(item => <button key={item.id} type="button" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)} className={`block w-full rounded-lg border p-3 text-left text-sm ${selected === item.id ? "border-primary bg-primary/10" : "bg-card"}`}><span className="font-semibold">{item.title} {passed.includes(item.id) && "✓"}</span><span className="block text-xs text-muted-foreground">{item.language}</span></button>)}
        </nav>
        <div className="min-w-0 space-y-4">
          <div className="rounded-xl border bg-card p-4"><h2 className="text-xl font-semibold">{exercise.title}</h2><p className="my-2 text-sm">{exercise.description}</p><details className="text-sm"><summary className="cursor-pointer font-semibold text-primary">Need a hint?</summary><p className="mt-2 text-muted-foreground">{exercise.hint}</p></details></div>
          <Playground key={exercise.id} defaultLanguage={exercise.language} expectedOutput={exercise.expected}
            initialPython={exercise.language === "python" ? exercise.starter : undefined}
            initialCsharp={exercise.language === "csharp" ? exercise.starter : undefined}
            initialSql={exercise.language === "sql" ? exercise.starter : undefined}
            initialJs={exercise.language === "javascript" ? exercise.starter : undefined}
            onPassed={() => setPassed(previous => previous.includes(exercise.id) ? previous : [...previous, exercise.id])} />
        </div>
      </div>
      <AiTutor />
    </div>
  );
}
