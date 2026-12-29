"use client";

import { useState } from "react";
import { getTracks, getLessonsForTrack } from "@/lib/curriculum";

export default function AssessmentPage() {
  const [track, setTrack] = useState(getTracks()[0].id);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const questions = getLessonsForTrack(track).flatMap(lesson => lesson.learning_guide?.questions ?? []).slice(0, 12);
  const score = questions.filter((question, index) => answers[index] === question.answer).length;
  const passed = questions.length > 0 && score / questions.length >= .8;
  return <div className="mx-auto max-w-3xl space-y-5 p-5 sm:p-8">
    <h1 className="text-3xl font-bold">Track knowledge check</h1>
    <p className="text-muted-foreground">Review concepts with a self-assessment. Results are local and do not constitute an accredited qualification.</p>
    <label className="block space-y-2 text-sm">Learning path
      <select value={track} onChange={event => { setTrack(event.target.value); setAnswers({}); setSubmitted(false); }} className="block w-full rounded-lg border bg-card p-3">
        {getTracks().map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
    </label>
    {questions.length === 0 && <p>This track does not yet contain quiz questions.</p>}
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); setSubmitted(true); }}>
      {questions.map((question, index) => <fieldset key={index} className="space-y-2 rounded-xl border bg-card p-4">
        <legend className="font-semibold">{index + 1}. {question.prompt}</legend>
        {question.choices.map((choice, option) => <label key={option} className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm"><input type="radio" name={`question-${index}`} checked={answers[index] === option} disabled={submitted} onChange={() => setAnswers(previous => ({ ...previous, [index]: option }))}/>{choice}</label>)}
        {submitted && <p className="text-sm text-muted-foreground">{answers[index] === question.answer ? "Correct. " : "Incorrect. "}{question.explanation}</p>}
      </fieldset>)}
      {questions.length > 0 && !submitted && <button type="submit" disabled={Object.keys(answers).length !== questions.length} className="rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-50">Submit answers</button>}
    </form>
    {submitted && <section role="status" className="space-y-3 rounded-xl border bg-card p-5">
      <h2 className="text-xl font-semibold">{passed ? "Knowledge check passed" : "Keep practicing"}</h2><p>{score} of {questions.length} correct. Passing threshold: 80%.</p>
      {passed && <button type="button" onClick={() => {
        const content = `DevForge Core — local practice record\nTrack: ${getTracks().find(item => item.id === track)?.title}\nScore: ${score}/${questions.length}\nDate: ${new Date().toLocaleDateString()}\nSelf-assessment only. Not accredited or independently verified.`;
        const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
        const link = document.createElement("a"); link.href = url; link.download = "devforge-practice-record.txt"; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      }} className="rounded-lg border px-4 py-2">Download practice record</button>}
      <button type="button" onClick={() => { setAnswers({}); setSubmitted(false); }} className="block text-sm font-semibold text-primary">Try again</button>
    </section>}
  </div>;
}
