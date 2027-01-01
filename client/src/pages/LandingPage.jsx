import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu } from "lucide-react";

import { Citation, Code, Preview, Tree, Workspace } from "../components/landing/Previews";
import Brand from "../components/ui/Brand";
import Tabs from "../components/ui/Tabs";
import { PROJECTS_ENABLED } from "../features";

const SOURCE = "https://github.com/riddhi191203/CodeMind-AI";

const nav = [
  ["Product", "#product"],
  ["Features", "#features"],
  ["How it works", "#how"],
  ...(PROJECTS_ENABLED ? [["GitHub", "#github"]] : []),
  ["FAQ", "#faq"],
];

// [preview, title, text, grid width, needs projects]
const features = [
  ["review", "AI code review", "A quality score, security risks and concrete suggestions.", "lg:col-span-3"],
  ["error", "Error solver", "Paste a stack trace and get the likely cause with a corrected version.", "lg:col-span-3"],
  ["chat", "Questions about your project", "Answers cite the files and lines they come from, and citations are checked.", "lg:col-span-4", true],
  ["refactor", "Refactoring", "Cleaner names and smaller functions, shown as a change you can compare.", "lg:col-span-2"],
  ["translate", "Translation", "Convert between nine languages, with notes on behaviour differences.", "lg:col-span-2"],
  ["complexity", "Complexity analysis", "Time and space complexity, explained and charted.", "lg:col-span-2"],
  ["architecture", "Architecture view", "Which folders import which, plus circular imports. No AI involved.", "lg:col-span-2", true],
  ["docs", "Documentation", "Overview, onboarding, API routes and code reference.", "lg:col-span-2", true],
  ["pulls", "Pull request review", "A draft review from the diff. Nothing is posted until you confirm.", "lg:col-span-2", true],
  ["editor", "Browser editor", "Write and run code, then save it as a snippet.", "lg:col-span-2"],
].filter((item) => PROJECTS_ENABLED || !item[4]);

const steps = PROJECTS_ENABLED
  ? [
      ["Connect or upload", "Import a repository from GitHub, or upload a ZIP. You can also just paste code."],
      ["Explore and analyse", "Browse files, search, ask questions and see how folders depend on each other."],
      ["Improve the code", "Get reviews, fixes and tests, then compare the changes before you use them."],
    ]
  : [
      ["Paste or upload", "Add your code. The language is detected for you."],
      ["Analyse", "Review it, solve an error or check its complexity."],
      ["Improve the code", "Compare the changes, copy what you want and find the report later."],
    ];

const showcase = {
  files: ["File explorer", "Browse the whole project, search it, and open any file with its functions and imports listed."],
  ask: ["Assistant", "Ask about the code. Each answer links to the lines it used, and warns you about any it cannot match."],
  map: ["Architecture", "A diagram of folder imports built from your code, with circular imports called out."],
  docs: ["Documentation", "API routes and code reference come straight from the code. Overview and onboarding are written by AI."],
};

const showcasePicture = {
  files: (
    <div className="grid sm:grid-cols-[220px_1fr]">
      <Tree className="border-line bg-sidebar sm:border-r" />
      <Code className="bg-canvas" lines={[["import { charge } from \"./payment.js\";", "dim"], [""], ["export async function checkout(cart) {"], ["  return charge(total(cart.items));"], ["}"]]} />
    </div>
  ),
  ask: (
    <div className="space-y-3 p-5 text-sm">
      <p className="ml-auto w-fit rounded-lg bg-raised px-3 py-2">What happens if the payment fails?</p>
      <p className="max-w-lg text-muted">checkout() does not catch the error from charge(), so it reaches the route handler.</p>
      <p className="flex flex-wrap gap-2"><Citation>services/cart.js:10-12</Citation><Citation>routes/orders.js:20-24</Citation></p>
    </div>
  ),
  map: <div className="mx-auto max-w-xl py-4"><Preview name="architecture" /></div>,
  docs: <Preview name="docs" />,
};

const questions = [
  ["Which languages are supported?", "Review and translation work with JavaScript, TypeScript, Python, Java, C++, C, Go, Rust and PHP. The editor runs all of these except TypeScript. Import links in projects are followed for JavaScript, TypeScript and Python."],
  ["Is my code private?", `Reports stay private unless you share them, and you can switch a share link off.${PROJECTS_ENABLED ? " A project is visible only to its owner, and secret files are left out when it is imported." : ""}`],
  ["What is sent to the AI?", "The code you submit goes to our AI provider, Groq. For project questions, only the parts of the code that were retrieved for your question are sent."],
  ["Where does my code run?", `Code you run in the editor is executed by JDoodle, not on the CodeMind server.${PROJECTS_ENABLED ? " Project tests run on GitHub Actions in your own repository." : ""}`],
  ["Are there limits?", `By default each account has 25 AI requests and 10 code runs a day, resetting at midnight UTC. There is also a daily limit for the whole app.${PROJECTS_ENABLED ? " Accounts can have 5 projects, with a ZIP of up to 25 MB." : ""}`],
  ["Can I delete my data?", "Yes. You can delete individual reports and snippets, or delete your whole account from Settings."],
];

const section = "mx-auto max-w-6xl scroll-mt-16 px-5 py-16 sm:py-24";
const heading = "text-2xl font-semibold tracking-tight sm:text-3xl";
const lead = "mt-3 max-w-xl text-muted";

function Showcase() {
  const [tab, setTab] = useState("files");

  return (
    <section id="product" className={`${section} border-t border-line`}>
      <h2 className={heading}>One workspace for a whole codebase</h2>
      <p className={lead}>{showcase[tab][1]}</p>
      <div className="mt-6">
        <Tabs label="Workspace areas" value={tab} onChange={setTab} tabs={Object.entries(showcase).map(([key, [name]]) => [key, name])} />
      </div>
      <figure role="tabpanel" aria-label={showcase[tab][0]} className="panel mt-4 min-h-56 overflow-hidden">
        {showcasePicture[tab]}
        <figcaption className="border-t border-line px-3 py-2 text-xs text-subtle">Illustrative sample</figcaption>
      </figure>
    </section>
  );
}

function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas text-fg">
      <a href="#main" className="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50">Skip to content</a>

      <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-5">
          <Brand />
          <nav aria-label="Main" className="hidden gap-6 text-sm text-muted md:flex">
            {nav.map(([label, href]) => <a key={href} href={href} className="hover:text-fg">{label}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className="hidden px-2 text-sm font-medium text-muted hover:text-fg sm:block">Sign in</Link>
            <Link to="/register" className="btn btn-primary whitespace-nowrap">Get started</Link>
            <details className="relative md:hidden" onClick={(event) => event.target.closest("a") && event.currentTarget.removeAttribute("open")}>
              <summary aria-label="Menu" className="btn btn-secondary list-none px-2 [&::-webkit-details-marker]:hidden"><Menu size={18} /></summary>
              <nav aria-label="Menu" className="panel absolute right-0 mt-2 w-44 bg-raised py-1 text-sm">
                {[...nav, ["Sign in", "/login"]].map(([label, href]) => <a key={href} href={href} className="block px-4 py-2 text-muted hover:bg-hover hover:text-fg">{label}</a>)}
              </nav>
            </details>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-14 sm:pt-20">
          <h1 className="max-w-3xl text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            Understand your codebase. Build with confidence.
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-muted">
            Review, debug, refactor and explore your projects with an AI-powered development workspace that understands your code.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-primary h-10 px-5">Get started</Link>
            <a href="#features" className="btn btn-secondary h-10 px-5">Explore features</a>
          </div>
          <div className="mt-12">
            <Workspace />
          </div>
        </section>

        <section id="features" className={`${section} border-t border-line`}>
          <h2 className={heading}>What you can do with it</h2>
          <p className={lead}>The pictures show sample code, not real results.</p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            {features.map(([key, title, text, width]) => (
              <li key={key} className={`panel flex min-w-0 flex-col overflow-hidden ${width}`}>
                <div className="px-4 pt-4">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted">{text}</p>
                </div>
                <div className="mt-auto pt-3">
                  <div aria-hidden="true" className="mx-4 mb-4 overflow-hidden rounded-lg border border-line bg-sidebar"><Preview name={key} /></div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section id="how" className={`${section} border-t border-line`}>
          <h2 className={heading}>How it works</h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {steps.map(([title, text], index) => (
              <li key={title} className="border-t border-line-strong pt-4">
                <span className="font-mono text-sm text-accent">{index + 1}</span>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        {PROJECTS_ENABLED && (
          <>
            <Showcase />
            <section id="github" className={`${section} grid gap-8 border-t border-line md:grid-cols-2`}>
              <div>
                <h2 className={heading}>Works with your GitHub repositories</h2>
                <p className={lead}>Connect through a GitHub App and choose which repositories it can see. CodeMind does not store a GitHub token.</p>
              </div>
              <ul className="divide-y divide-line text-sm leading-6 text-muted">
                <li className="py-3"><strong className="font-medium text-fg">Sync.</strong> A push to the default branch queues an update, and Sync fetches it on demand.</li>
                <li className="py-3"><strong className="font-medium text-fg">Pull requests.</strong> Review the diff with AI and choose which comments to post. It never approves or merges.</li>
                <li className="py-3"><strong className="font-medium text-fg">Tests.</strong> Run generated tests on GitHub Actions in your repository, using your minutes.</li>
              </ul>
            </section>
          </>
        )}

        <section id="faq" className={`${section} border-t border-line`}>
          <h2 className={heading}>Questions</h2>
          <div className="mt-6 max-w-3xl divide-y divide-line border-y border-line">
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary className="cursor-pointer py-4 font-medium hover:text-accent">{question}</summary>
                <p className="pb-4 text-sm leading-7 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={`${section} border-t border-line`}>
          <h2 className={heading}>Bring some code</h2>
          <p className={lead}>Create an account and run your first review.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/register" className="btn btn-primary h-10 px-5">Get started</Link>
            <Link to="/login" className="btn btn-secondary h-10 px-5">Sign in</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-6 px-5 py-8 text-sm text-muted">
          <Brand />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
            {nav.map(([label, href]) => <a key={href} href={href} className="hover:text-fg">{label}</a>)}
            <Link to="/login" className="hover:text-fg">Sign in</Link>
            <Link to="/register" className="hover:text-fg">Create account</Link>
            <a href={SOURCE} target="_blank" rel="noreferrer" className="hover:text-fg">Source code</a>
            <a href={`${SOURCE}/blob/main/LICENSE`} target="_blank" rel="noreferrer" className="hover:text-fg">MIT license</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
