import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import Editor from "@monaco-editor/react";
import toast from "react-hot-toast";
import { Bug, Gauge, Play, Terminal, Send, WandSparkles } from "lucide-react";

import api from "../api/api";
import MainLayout from "../layouts/MainLayout";
import ReviewOutput from "../components/ReviewOutput";
import { autoSelectLanguage, detectOnEditorPaste } from "../utils/announceLanguage";
import { detectLanguage, languageNames } from "../utils/detectLanguage";
import PageHeader from "../components/ui/PageHeader";
import BigOChart from "../components/charts/BigOChart";
import SnippetSaver from "../components/SnippetSaver";
import { getEditorPrefs, saveEditorPrefs } from "../utils/editorPrefs";

const languages = ["JavaScript", "TypeScript", "Python", "Java", "C++", "C", "Go", "Rust", "PHP"];

const samples = {
  error: `def divide(a, b):\n    return a / b\n\nprint(divide(10, 0))`,
  refactor: `function calc(a,b,c){\n  var r=0;\n  if(c=='add'){r=a+b;}\n  else if(c=='sub'){r=a-b;}\n  else if(c=='mul'){r=a*b;}\n  else if(c=='div'){r=a/b;}\n  return r;\n}`,
  complexity: `function hasDuplicates(arr) {\n  for (let i = 0; i < arr.length; i++) {\n    for (let j = i + 1; j < arr.length; j++) {\n      if (arr[i] === arr[j]) return true;\n    }\n  }\n  return false;\n}`,
  editor: `// Welcome to CodeMind editor\nconst greet = (name) => \`Hello, \${name}!\`;\nconsole.log(greet("world"));`,
};

// Only languages the code runner supports, each with a program that runs as is.
const starters = {
  JavaScript: 'console.log("Hello CodeMind");',
  Python: 'print("Hello CodeMind")',
  Java: 'public class Main {\n  public static void main(String[] args) {\n    System.out.println("Hello CodeMind");\n  }\n}',
  "C++": '#include <iostream>\n\nint main() {\n  std::cout << "Hello CodeMind";\n}',
  C: '#include <stdio.h>\n\nint main() {\n  printf("Hello CodeMind");\n}',
  Go: 'package main\n\nimport "fmt"\n\nfunc main() {\n  fmt.Println("Hello CodeMind")\n}',
  Rust: 'fn main() {\n  println!("Hello CodeMind");\n}',
  PHP: '<?php\necho "Hello CodeMind";',
};

const runnable = Object.keys(starters).map((name) => [name, name.toLowerCase().replace("c++", "cpp")]);

// For the textareas: pick the language when code is pasted in. These pickers use display names.
const detectOnPaste = (event, language, setLanguage) => {
  if (event.nativeEvent.inputType !== "insertFromPaste") return;
  autoSelectLanguage(event.target.value, normalizeLanguage(language), (id) => setLanguage(languageNames[id]));
};

const refactorGoals = {
  "Clean naming": "Use clear, consistent names.",
  Modularize: "Split the code into small functions.",
  "Remove redundancy": "Remove duplicated and dead code.",
};

const normalizeLanguage = (language) => language.toLowerCase().replace("c++", "cpp");

const extractFirstCodeBlock = (markdown = "") => {
  const match = markdown.match(/```[\w+-]*\n([\s\S]*?)```/);
  return match?.[1]?.trim() || "";
};

function PageTitle({ title, subtitle, action, icon: Icon, onAction, loading }) {
  return (
    <PageHeader title={title} subtitle={subtitle}>
      <button type="button" onClick={onAction} disabled={loading} className="btn btn-primary">
        <Icon size={16} />
        {loading ? "Working..." : action}
      </button>
    </PageHeader>
  );
}

function LanguageSelect({ value, onChange }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-slate-200">Language</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-xl border border-white/10 bg-[#0b0e20] px-4 text-slate-100 outline-none focus:border-violet-400/60"
      >
        {languages.map((language) => (
          <option key={language} className="bg-slate-950">{language}</option>
        ))}
      </select>
    </label>
  );
}

function ToolCard({ children }) {
  return (
    <section className="panel p-5">
      {children}
    </section>
  );
}

function OutputPanel({ emptyIcon: Icon, emptyTitle, emptyText, loading, output }) {
  return (
    <ToolCard>
      <div className="min-h-[520px] overflow-auto">
        {loading ? (
          <div className="flex min-h-[520px] flex-col items-center justify-center text-center">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/10 border-t-violet-400" />
            <p className="mt-5 text-slate-400">CodeMind is generating your report...</p>
          </div>
        ) : output ? (
          <ReviewOutput review={output} />
        ) : (
          <div className="flex min-h-[520px] flex-col items-center justify-center text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-violet-500/20 text-violet-300">
              <Icon size={32} />
            </div>
            <h2 className="mt-6 text-2xl font-bold text-white">{emptyTitle}</h2>
            <p className="mt-3 max-w-md text-slate-400">{emptyText}</p>
          </div>
        )}
      </div>
    </ToolCard>
  );
}

function ErrorSolver() {
  const [language, setLanguage] = useState("Python");
  const [code, setCode] = useState(samples.error);
  const [errorMessage, setErrorMessage] = useState("ZeroDivisionError: division by zero");
  const [stackTrace, setStackTrace] = useState('File "main.py", line 2, in divide\n  return a / b\nZeroDivisionError: division by zero');
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);

  const solve = async () => {
    try {
      setLoading(true);
      const { data } = await api.post("/api/review/error-solver", {
        language: normalizeLanguage(language),
        code,
        errorMessage,
        stackTrace,
      });
      setOutput(data.review);
      toast.success("Error diagnosis generated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to solve error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <PageTitle title="AI Error Solver" subtitle="Cause, fix, corrected code and prevention tips." action="Solve error" icon={Bug} onAction={solve} loading={loading} />
      <div className="grid grid-cols-1 gap-7 xl:grid-cols-[0.95fr_1.05fr]">
        <ToolCard>
          <LanguageSelect value={language} onChange={setLanguage} />
          <label className="mt-6 block">
            <span className="mb-2 block text-sm font-bold text-slate-200">Error message</span>
            <textarea rows={3} maxLength={4000} value={errorMessage} onChange={(event) => setErrorMessage(event.target.value)} className="w-full resize-none rounded-xl border border-white/10 bg-[#0b0e20] px-4 py-3 font-mono text-sm text-slate-100 outline-none focus:border-violet-400/60" />
          </label>
          <label className="mt-6 block">
            <span className="mb-2 block text-sm font-bold text-slate-200">Stack trace</span>
            <textarea rows={5} maxLength={8000} value={stackTrace} onChange={(event) => setStackTrace(event.target.value)} className="w-full resize-none rounded-xl border border-white/10 bg-[#0b0e20] px-4 py-3 font-mono text-sm text-slate-100 outline-none focus:border-violet-400/60" />
          </label>
          <label className="mt-6 block">
            <span className="mb-2 block text-sm font-bold text-slate-200">Source code</span>
            <textarea rows={8} value={code} onChange={(event) => { setCode(event.target.value); detectOnPaste(event, language, setLanguage); }} className="w-full resize-none rounded-xl border border-white/10 bg-[#0b0e20] px-4 py-3 font-mono text-sm text-slate-100 outline-none focus:border-violet-400/60" />
          </label>
        </ToolCard>
        <OutputPanel emptyIcon={Bug} emptyTitle="Submit an error to see the diagnosis here." emptyText="CodeMind will explain the root cause, patch the code, and add prevention tips." loading={loading} output={output} />
      </div>
    </MainLayout>
  );
}

function Refactor() {
  const [language, setLanguage] = useState("JavaScript");
  const [beforeCode, setBeforeCode] = useState(samples.refactor);
  const [afterCode, setAfterCode] = useState("");
  const [output, setOutput] = useState("");
  const [loading, setLoading] = useState(false);
  const [score, setScore] = useState(null);
  const [goals, setGoals] = useState(Object.keys(refactorGoals));

  const toggleGoal = (goal) =>
    setGoals((current) =>
      current.includes(goal) ? current.filter((item) => item !== goal) : [...current, goal]
    );

  const refactor = async () => {
    try {
      setLoading(true);
      const { data } = await api.post("/api/review/refactor", {
        language: normalizeLanguage(language),
        code: beforeCode,
        problemStatement: ["Improve readability.", ...goals.map((goal) => refactorGoals[goal])].join(" "),
      });
      setOutput(data.review);
      setScore(data.report?.qualityScore ?? null);
      setAfterCode(data.report?.refactoredCode || extractFirstCodeBlock(data.review) || "// Refactored code will appear here.");
      toast.success("Refactor generated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to refactor code");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <PageTitle title="AI Refactoring Engine" subtitle="Clean code conversion, better naming, modularization." action="Refactor now" icon={WandSparkles} onAction={refactor} loading={loading} />
      <ToolCard>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[220px_repeat(3,1fr)]">
          <LanguageSelect value={language} onChange={setLanguage} />
          {Object.keys(refactorGoals).map((goal) => {
            const on = goals.includes(goal);
            return (
              <button key={goal} type="button" role="switch" aria-checked={on} onClick={() => toggleGoal(goal)} className="flex h-20 items-center justify-between rounded-2xl border border-white/10 bg-[#0b0e20] px-4 text-slate-100">
                {goal}
                <span className={`h-7 w-12 shrink-0 rounded-full p-1 ${on ? "bg-indigo-500" : "bg-white/15"}`}>
                  <span className={`block h-5 w-5 rounded-full bg-[#0b0e20] transition ${on ? "translate-x-5" : ""}`} />
                </span>
              </button>
            );
          })}
        </div>
      </ToolCard>
      <div className="mt-7 grid items-center gap-6 xl:grid-cols-[1fr_auto_1fr]">
        <div>
          <div className="mb-3 flex items-center justify-between"><p className="font-bold uppercase tracking-[0.22em] text-slate-400">Before</p></div>
          <textarea value={beforeCode} onChange={(event) => { setBeforeCode(event.target.value); detectOnPaste(event, language, setLanguage); }} rows={16} className="w-full resize-none rounded-2xl border border-white/10 bg-[#0b0e20] p-4 font-mono text-sm leading-6 text-slate-100 outline-none focus:border-violet-400/60" />
        </div>
        <button type="button" onClick={refactor} disabled={loading} className="brand-gradient mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white shadow-xl shadow-violet-950/40 disabled:opacity-60"><Send size={24} className="rotate-90 xl:rotate-0" /></button>
        <div>
          <div className="mb-3 flex items-center justify-between"><p className="font-bold uppercase tracking-[0.22em] text-indigo-400">After</p>{score !== null && <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-bold text-emerald-300">Quality score {score}</span>}</div>
          <textarea value={afterCode || "// Click Refactor now to generate cleaner code."} readOnly rows={16} className="w-full resize-none rounded-2xl border border-white/10 bg-[#0b0e20] p-4 font-mono text-sm leading-6 text-slate-100 outline-none" />
        </div>
      </div>
      {output && <div className="mt-7"><ToolCard><ReviewOutput review={output} /></ToolCard></div>}
    </MainLayout>
  );
}

function Complexity() {
  const [language, setLanguage] = useState("JavaScript");
  const [code, setCode] = useState(samples.complexity);
  const [output, setOutput] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  const analyze = async () => {
    try {
      setLoading(true);
      const { data } = await api.post("/api/review/complexity", {
        language: normalizeLanguage(language),
        code,
      });
      setOutput(data.review);
      setReport(data.report);
      toast.success("Complexity report generated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to analyze complexity");
    } finally {
      setLoading(false);
    }
  };

  return (
    <MainLayout>
      <PageTitle title="Complexity Analyzer" subtitle="Time / space complexity, inefficient loops, recursion tips." action="Analyze" icon={Gauge} onAction={analyze} loading={loading} />
      <div className="grid grid-cols-1 gap-7 xl:grid-cols-[1fr_0.95fr]">
        <ToolCard>
          <LanguageSelect value={language} onChange={setLanguage} />
          <textarea value={code} onChange={(event) => { setCode(event.target.value); detectOnPaste(event, language, setLanguage); }} rows={18} className="mt-6 w-full resize-none rounded-2xl border border-white/10 bg-[#0b0e20] p-4 font-mono text-sm leading-6 text-slate-100 outline-none focus:border-violet-400/60" />
        </ToolCard>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-5">
            {[["Time", report?.complexity?.time || "Run analyzer", "text-amber-300"], ["Space", report?.complexity?.space || "Run analyzer", "text-emerald-300"]].map(([title, value, color]) => (
              <ToolCard key={title}><p className="text-xs font-medium text-slate-400">{title} complexity</p><p className={`mt-3 font-semibold ${color}`}>{value}</p></ToolCard>
            ))}
          </div>
          <ToolCard>
            <h2 className="flex items-center gap-3 text-xl font-bold text-white"><Gauge size={22} className="text-indigo-400" />Growth chart</h2>
            <div className="mt-6 rounded-2xl bg-[#0b0e20] p-5"><BigOChart time={report?.complexity?.time} /></div>
          </ToolCard>
          <ToolCard>{loading ? <p className="text-slate-400">Analyzing...</p> : output ? <ReviewOutput review={output} /> : <p className="text-slate-400">Run analysis to see inefficient loops and recursion tips.</p>}</ToolCard>
        </div>
      </div>
    </MainLayout>
  );
}

function CodeEditor() {
  // Filled in when a saved snippet is opened.
  const opened = useLocation().state?.snippet;

  const [language, setLanguage] =
    useState(opened?.language || "javascript");

  const [prefs, setPrefs] = useState(getEditorPrefs);
  const theme = prefs.theme;

  const [code, setCode] =
    useState(opened?.code ?? starters.JavaScript);

  const [output, setOutput] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  const lineCount = useMemo(
    () =>
      code.split("\n").length,
    [code]
  );

  const changeLanguage = (next) => {
    const starterFor = (value) => starters[runnable.find(([, id]) => id === value)?.[0]];
    // Swap in the new starter, but never overwrite code the user has written.
    if (!code.trim() || code === starterFor(language)) setCode(starterFor(next));
    setLanguage(next);
  };

  const runnableIds = runnable.map(([, id]) => id);

  const handleMount = detectOnEditorPaste(setLanguage, runnableIds);

  const runCode = async () => {
    if (detectLanguage(code) === "typescript") {
      toast.error("TypeScript can't be run here");
      return;
    }

    // Typed code can differ from the picker too, so check before running.
    const target = autoSelectLanguage(code, language, setLanguage, runnableIds);

    try {

      setLoading(true);

      setOutput("");

      const { data } =
        await api.post(
          "/api/editor/run",
          {
            language: target,
            code,
          }
        );

      setOutput(
        data.output ||
          "No output"
      );

      toast.success(
        "Code executed"
      );

    } catch (error) {

      console.log(error);

      setOutput(
        "Execution failed"
      );

      toast.error(
        error.response?.data
          ?.message ||
          "Failed to execute code"
      );

    } finally {

      setLoading(false);

    }
  };

  return (
    <MainLayout>

      {/* HEADER */}

      <PageHeader title="Code Editor" subtitle="Write and run code in the browser.">
        <button type="button" onClick={runCode} disabled={loading} className="btn btn-primary">
          <Play size={16} />
          {loading ? "Running..." : "Run code"}
        </button>
      </PageHeader>

      {/* MAIN GRID */}

      <div className="grid grid-cols-1 gap-7 xl:grid-cols-[1.2fr_0.8fr]">

        {/* LEFT PANEL */}

        <div className="panel p-5">

          {/* TOP BAR */}

          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">

            <select
              value={language}
              onChange={(e) => changeLanguage(e.target.value)}
              aria-label="Language"
              className="h-11 rounded-xl border border-white/10 bg-[#0b0e20] px-4 text-white outline-none"
            >

              {runnable.map(([name, id]) => (
                <option key={id} value={id}>{name}</option>
              ))}
              {/* A saved snippet can be in a language that can't be run. */}
              {!runnableIds.includes(language) && <option value={language}>{languageNames[language]}</option>}

            </select>

            <div className="flex items-center gap-3">

              <button
                onClick={() => setPrefs(saveEditorPrefs({ theme: theme === "vs-dark" ? "light" : "vs-dark" }))}
                className="rounded-xl border border-white/10 bg-[#0b0e20] px-4 py-2 text-white"
              >
                {theme ===
                "vs-dark"
                  ? "Dark"
                  : "Light"}
              </button>

              <span className="rounded-xl bg-[#0b0e20] px-4 py-2 text-slate-400">
                {lineCount} {lineCount === 1 ? "line" : "lines"}
              </span>

            </div>

          </div>

          <SnippetSaver opened={opened} language={language} code={code} />

          {/* MONACO EDITOR */}

          <div className="h-[400px] sm:h-[500px] lg:h-[600px] xl:h-[700px] overflow-hidden rounded-2xl border border-white/10">

            <Editor
              height="100%"
              onMount={handleMount}
              language={language}
              theme={theme}
              value={code}
              onChange={(value) =>
                setCode(
                  value || ""
                )
              }
              options={{
                fontSize: prefs.fontSize,

                minimap: {
                  enabled: false,
                },

                wordWrap: prefs.wordWrap,

                scrollBeyondLastLine: false,

                automaticLayout: true,

                padding: {
                  top: 16,
                },
              }}
            />

          </div>

        </div>

        {/* RIGHT PANEL */}

        <div className="panel p-5">

          <div className="mb-5 flex items-center gap-3 border-b border-white/10 pb-4">

            <Terminal className="text-emerald-400" />

            <h2 className="text-xl font-bold text-white">
              Console Output
            </h2>

          </div>

          <div className="h-[250px] sm:h-[350px] lg:h-[450px] xl:h-[700px] overflow-auto rounded-2xl bg-black p-5 font-mono text-sm text-emerald-300">

            {loading ? (

              <div className="flex h-full items-center justify-center">

                Running code...

              </div>

            ) : (

              <pre data-testid="console-output" className="whitespace-pre-wrap">
                {output ||
                  "Run code to see output"}
              </pre>

            )}

          </div>

        </div>

      </div>

    </MainLayout>
  );
}

export { CodeEditor, Complexity, ErrorSolver, Refactor };