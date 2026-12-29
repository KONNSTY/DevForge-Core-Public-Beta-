import Link from "next/link";

const projects = [
  { title: "Personal portfolio", level: "Beginner", stack: "HTML · CSS · JavaScript", steps: ["Build a page with semantic header, main and footer.", "Style the layout for mobile and desktop.", "Add an interactive project filter.", "Check keyboard navigation and readable contrast."], outcome: "A responsive portfolio page with accessible interactions." },
  { title: "Invoice calculator", level: "Beginner", stack: "C# · Console", steps: ["Create a product price and quantity.", "Compute subtotal and validate inputs.", "Add a discount and calculate the final amount.", "Test zero, positive and invalid quantities."], outcome: "A small command-line program with reproducible calculations." },
  { title: "Product inventory", level: "Intermediate", stack: "SQL · SQLite", steps: ["Design products and orders tables.", "Insert sample records.", "Write filtered queries and a join.", "Create a summary with GROUP BY."], outcome: "A database exercise with query results checked in the SQL lab." },
  { title: "Task management API", level: "Intermediate", stack: "ASP.NET Core · REST", steps: ["Define a Task DTO and a small in-memory repository.", "Implement GET, POST, PATCH and DELETE endpoints.", "Validate incoming data and return correct HTTP status codes.", "Exercise the API in a local development environment."], outcome: "A local Web API. Requires .NET SDK; the browser sandbox does not host HTTP servers." },
];

export default function ProjectsPage() {
  return <div className="mx-auto max-w-5xl space-y-6 p-5 sm:p-8">
    <h1 className="text-3xl font-bold">Build your own projects</h1>
    <p className="text-muted-foreground">Apply what you know with practical guided project briefs. These are self-directed projects, not hosted applications.</p>
    <div className="grid gap-4 md:grid-cols-2">{projects.map(project => <article key={project.title} className="space-y-4 rounded-xl border bg-card p-5">
      <p className="text-xs font-semibold text-primary">{project.level} · {project.stack}</p>
      <h2 className="text-xl font-bold">{project.title}</h2>
      <ol className="list-decimal space-y-2 pl-5 text-sm">{project.steps.map(step => <li key={step}>{step}</li>)}</ol>
      <p className="text-sm text-muted-foreground">{project.outcome}</p>
      <Link href="/lab" className="text-sm font-semibold text-primary hover:underline">Open practice lab →</Link>
    </article>)}</div>
  </div>;
}
