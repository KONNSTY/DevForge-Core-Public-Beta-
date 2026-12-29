import Link from "next/link";
import { ArrowRight, BookOpen, Code2, GraduationCap, ShieldCheck } from "lucide-react";
import { lessons, getTracks } from "@/lib/curriculum";

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 p-5 py-12 sm:p-10">
      <section className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5">
          <p className="text-sm font-semibold text-primary">DEVFORGE CORE · FREE TO LEARN</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">Learn to code.<br />Build real things.</h1>
          <p className="max-w-xl text-lg text-muted-foreground">Start with the basics and learn web development, Python, C#, SQL and the fundamentals of software engineering at your own pace.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/tracks" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground">Start learning <ArrowRight size={18}/></Link>
            <Link href="/lab" className="inline-flex min-h-11 items-center gap-2 rounded-lg border px-5 py-3 font-semibold">Try the code lab <Code2 size={18}/></Link>
          </div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck size={16}/> No account required. Progress stays on your device.</p>
        </div>
        <div className="overflow-hidden rounded-2xl border bg-slate-950 shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-800 p-4 text-sm text-slate-400"><span>hello.py</span><span>Python</span></div>
          <pre className="overflow-auto p-6 text-sm leading-7 text-slate-200"><code><span className="text-sky-300">def</span>{" greet(name):\n    "}<span className="text-sky-300">return</span>{" f\"Hello, {name}!\"\n\n"}<span className="text-emerald-300">print</span>{'(greet("developer"))'}</code></pre>
          <div className="border-t border-slate-800 p-4 font-mono text-sm text-emerald-300">Hello, developer!</div>
        </div>
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { href: "/tracks", icon: BookOpen, title: `${lessons.length} lessons`, description: `${getTracks().length} structured learning paths from beginner to advanced.` },
          { href: "/lab", icon: Code2, title: "Interactive practice", description: "Write code and check your output in hands-on exercises." },
          { href: "/courses", icon: GraduationCap, title: "Course library", description: "Explore guided CS50 topic mappings and resources." },
        ].map(({href, icon: Icon, title, description}) => <Link key={href} href={href} className="space-y-2 rounded-xl border bg-card p-5 hover:border-primary/60"><Icon className="text-primary" size={24}/><h2 className="font-semibold">{title}</h2><p className="text-sm text-muted-foreground">{description}</p></Link>)}
      </section>
      <section className="rounded-2xl border bg-card p-6 sm:p-8">
        <h2 className="text-2xl font-bold">Your first learning journey</h2>
        <ol className="my-5 grid gap-4 sm:grid-cols-3">
          {["Learn a concept with an explanation.", "Try an exercise and check your understanding.", "Build a small project and review your progress."].map((item, index) => <li key={item} className="flex gap-3 text-sm"><span className="font-bold text-primary">{index + 1}.</span>{item}</li>)}
        </ol>
        <Link href="/dashboard" className="font-semibold text-primary hover:underline">Open your learning dashboard →</Link>
      </section>
    </div>
  );
}
