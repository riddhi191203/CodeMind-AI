import { Link } from "react-router-dom";
import { ArrowLeftRight, ArrowRight, Bug, Code2, Gauge, GitCompare, LineChart, MessageSquare, Share2 } from "lucide-react";

import ReviewPreview from "../components/ReviewPreview";
import Brand from "../components/ui/Brand";

const languages = ["JavaScript", "TypeScript", "Python", "Java", "C++", "C", "Go", "Rust", "PHP"];

// The third entry widens a card on large screens so the grid fills evenly.
const features = [
  [Code2, "AI code review", "A quality score, security risks and concrete suggestions for any snippet or file.", "lg:col-span-2"],
  [Bug, "Error solver", "Paste a stack trace and get the root cause with a corrected version."],
  [GitCompare, "Side-by-side diffs", "See exactly which lines changed before you copy them."],
  [ArrowLeftRight, "Code translator", "Convert a program between nine languages and compare both versions.", "lg:col-span-2"],
  [Gauge, "Complexity analysis", "Time and space complexity, explained and charted."],
  [MessageSquare, "AI chat", "Ask follow-up questions about code, errors or DSA."],
  [Share2, "Shareable reports", "Turn a report into a public link, and switch it off any time."],
  [LineChart, "Progress dashboard", "Track your quality score over time and see what you review most.", "lg:col-span-3"],
];

const steps = [
  ["Paste or upload", "Drop in your code. The language is detected for you."],
  ["Pick a tool", "Review, fix, refactor, translate or analyse it."],
  ["Compare and keep", "Check the diff, copy what you want and find the report later."],
];

const sectionClass = "mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:py-20";
const headingClass = "text-2xl font-bold tracking-tight sm:text-3xl";

function LandingPage() {
  return (
    <div className="min-h-screen bg-[#070918] text-white">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070918]/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <Brand />
          <nav className="hidden gap-8 text-sm text-slate-400 md:flex">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#languages" className="hover:text-white">Languages</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className="hidden px-3 text-sm font-semibold text-slate-300 hover:text-white sm:block">Sign in</Link>
            <Link to="/register" className="btn btn-primary whitespace-nowrap max-sm:!px-3 max-sm:!text-sm">Get started</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="code-grid border-b border-white/10">
          <div className="bg-[radial-gradient(ellipse_at_top,rgba(109,94,240,0.28),transparent_65%)] px-5 py-16 text-center sm:py-20">
            <h1 className="mx-auto max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl sm:leading-[1.08]">
              Code review that <span className="block text-violet-300">shows you the fix</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-slate-400 sm:text-lg">
              CodeMind reviews your code, explains errors and refactors messy functions across nine languages.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/register" className="btn btn-primary px-6">
                Start reviewing free<ArrowRight size={16} />
              </Link>
              <Link to="/login" className="btn btn-secondary px-6">Sign in</Link>
            </div>
            <div className="mx-auto mt-14 max-w-2xl">
              <ReviewPreview />
            </div>
          </div>
        </section>

        <section id="features" className={sectionClass}>
          <h2 className={headingClass}>One workspace for the whole loop</h2>
          <p className="mt-2 text-slate-400">From a broken stack trace to a report you can share.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map(([Icon, title, text, span = ""]) => (
              <article key={title} className={`panel p-6 transition-colors hover:border-violet-400/40 ${span}`}>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Icon size={19} />
                </span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-400">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className={`${sectionClass} border-t border-white/10`}>
          <h2 className={headingClass}>How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {steps.map(([title, text], index) => (
              <li key={title} className="border-t-2 border-violet-500/50 pt-4">
                <span className="font-mono text-xs text-violet-300">Step {index + 1}</span>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-slate-400">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="languages" className={`${sectionClass} border-t border-white/10`}>
          <h2 className={headingClass}>Works in your language</h2>
          <ul className="mt-6 flex flex-wrap gap-2.5">
            {languages.map((language) => (
              <li key={language} className="panel px-4 py-2 font-mono text-sm text-slate-300">{language}</li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-16">
          <div className="panel flex flex-col items-center gap-5 bg-[linear-gradient(135deg,#201a52,#0e1126_70%)] px-6 py-12 text-center">
            <h2 className={headingClass}>Review your first file</h2>
            <p className="text-sm text-slate-400">Create a free account and paste in some code.</p>
            <Link to="/register" className="btn btn-primary px-6">
              Create free account<ArrowRight size={16} />
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-xs text-slate-500">
          <span>CodeMind AI</span>
          <a href="https://github.com/riddhi191203/CodeMind-AI" target="_blank" rel="noreferrer" className="hover:text-white">Source code on GitHub</a>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
