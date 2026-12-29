"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, Upload, Trophy } from "lucide-react";
import { getTracks, lessons, getLessonsForTrack } from "@/lib/curriculum";
import { useProgress, normalizeProgress } from "@/hooks/useProgress";

export default function Dashboard() {
  const { progress, isHydrated, updateProgress } = useProgress();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");
  const completed = lessons.filter(lesson => progress[lesson.track_id]?.completedLessons.includes(lesson.lesson_id));
  const next = lessons.find(lesson => !progress[lesson.track_id]?.completedLessons.includes(lesson.lesson_id));
  const activity = new Set(Object.values(progress).flatMap(item => item.activityDays ?? []));
  const formatDay = (day: Date) => [day.getFullYear(), String(day.getMonth() + 1).padStart(2, "0"), String(day.getDate()).padStart(2, "0")].join("-");
  let streak = 0;
  const day = new Date();
  if (!activity.has(formatDay(day))) day.setDate(day.getDate() - 1);
  while (activity.has(formatDay(day)) && streak < 366) { streak++; day.setDate(day.getDate() - 1); }
  const xp = completed.reduce((sum, lesson) => sum + lesson.xp, 0);
  const completedPaths = getTracks().filter(track => {
    const all = getLessonsForTrack(track.id);
    return all.length > 0 && all.every(lesson => progress[track.id]?.completedLessons.includes(lesson.lesson_id));
  });
  function exportProgress() {
    const blob = new Blob([JSON.stringify({ version: 1, progress }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "devforge-progress.json"; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importProgress(file: File | undefined) {
    if (!file) return;
    if (file.size > 1024 * 1024) { setMessage("File too large. Please select a progress backup below 1 MB."); return; }
    try {
      const data = JSON.parse(await file.text());
      if (data?.version !== 1 || !data.progress || typeof data.progress !== "object" || Array.isArray(data.progress)) throw new Error();
      const imported = normalizeProgress(data.progress);
      const merged = { ...progress };
      for (const [key, value] of Object.entries(imported)) {
        merged[key] = { completedLessons: [...new Set([...(progress[key]?.completedLessons ?? []), ...value.completedLessons])], xp: 0, lastAccessed: Math.max(progress[key]?.lastAccessed ?? 0, value.lastAccessed), activityDays: [...new Set([...(progress[key]?.activityDays ?? []), ...(value.activityDays ?? [])])] };
      }
      updateProgress(merged);
      setMessage("Progress imported and merged with your existing data.");
    } catch { setMessage("Invalid backup file. Your existing progress was not changed."); }
    finally { if (fileRef.current) fileRef.current.value = ""; }
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-5 sm:p-8">
      <h1 className="text-3xl font-bold">Your learning dashboard</h1>
      <p className="text-muted-foreground">Your personal progress is stored on this device. No account is needed.</p>
      <div className="grid gap-3 sm:grid-cols-4">
        {[["Lessons completed", `${completed.length}/${lessons.length}`], ["Experience points", xp], ["Level", Math.floor(xp / 250) + 1], ["Day streak", streak]].map(([label, value]) => <div key={label} className="rounded-xl border bg-card p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-3xl font-bold">{isHydrated ? value : "—"}</p></div>)}
      </div>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-xl font-semibold">Continue learning</h2>
        <progress max={lessons.length} value={completed.length} aria-label="Lessons completed" className="h-2 w-full accent-primary"/>
        {next ? <Link href={`/tracks/${next.track_id}/lessons/${next.lesson_id}`} className="inline-flex items-center gap-2 font-semibold text-primary">Next: {next.title} <ArrowRight size={16}/></Link> : <p>All lessons completed. Review your knowledge in the practice lab.</p>}
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 text-xl font-semibold"><Trophy size={20}/> Milestones</h2>
        <div className="grid gap-2 sm:grid-cols-2">{[{ title: "First steps", earned: completed.length >= 1 }, { title: "Consistent learner", earned: completed.length >= 10 }, { title: "Path explorer", earned: completedPaths.length >= 1 }, { title: "Curriculum complete", earned: completed.length === lessons.length }].map(item => <p key={item.title} className="rounded-lg border p-3 text-sm">{item.earned ? "✓ " : "○ "}{item.title}</p>)}</div>
        {completedPaths.length > 0 && <ul className="list-disc pl-5 text-sm">{completedPaths.map(track => <li key={track.id}>{track.title} — self-reported learning milestone</li>)}</ul>}
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="text-xl font-semibold">Back up progress</h2>
        <div className="flex flex-wrap gap-3"><button type="button" disabled={!isHydrated} onClick={exportProgress} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2"><Download size={16}/> Export</button><button type="button" disabled={!isHydrated} onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2"><Upload size={16}/> Import</button></div>
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={event => void importProgress(event.target.files?.[0])}/>
        <p role="status" className="text-sm text-muted-foreground">{message}</p>
      </section>
    </div>
  );
}
