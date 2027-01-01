import { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import Editor from "@monaco-editor/react";
import toast from "react-hot-toast";
import { Copy, Eraser, Moon, Play, Sun, Terminal } from "lucide-react";

import api from "../api/api";
import MainLayout from "../layouts/MainLayout";
import { autoSelectLanguage, detectOnEditorPaste } from "../utils/announceLanguage";
import { detectLanguage, languageNames } from "../utils/detectLanguage";
import PageHeader from "../components/ui/PageHeader";
import SnippetSaver from "../components/SnippetSaver";
import Resizer from "../components/ui/Resizer";
import { useStored } from "../utils/useStored";
import { FONT_SIZES, getEditorPrefs, saveEditorPrefs } from "../utils/editorPrefs";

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

// Milliseconds, for timing a run.
const now = () => performance.now();

function CodeEditor() {
  // Filled in when a saved snippet is opened.
  const opened = useLocation().state?.snippet;

  const [language, setLanguage] =
    useState(opened?.language || "javascript");

  const [prefs, setPrefs] = useState(getEditorPrefs);
  const theme = prefs.theme;
  const [outputWidth, setOutputWidth] = useStored("codemind-output-width", 380);

  const [code, setCode] =
    useState(opened?.code ?? starters.JavaScript);

  const [output, setOutput] =
    useState("");

  const [loading, setLoading] =
    useState(false);

  // How the last run went: { ok, seconds }.
  const [status, setStatus] = useState(null);
  const [cursor, setCursor] = useState({ line: 1, column: 1 });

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

  const detectPaste = detectOnEditorPaste(setLanguage, runnableIds);
  const handleMount = (editor, monaco) => {
    detectPaste(editor, monaco);
    editor.onDidChangeCursorPosition(({ position }) => setCursor({ line: position.lineNumber, column: position.column }));
  };

  const copyOutput = () =>
    navigator.clipboard
      .writeText(output)
      .then(() => toast.success("Output copied"))
      .catch(() => toast.error("Could not copy"));

  const runCode = async () => {
    if (detectLanguage(code) === "typescript") {
      toast.error("TypeScript can't be run here");
      return;
    }

    // Typed code can differ from the picker too, so check before running.
    const target = autoSelectLanguage(code, language, setLanguage, runnableIds);

    const started = now();
    const took = () => ((now() - started) / 1000).toFixed(1);

    try {

      setLoading(true);

      setOutput("");
      setStatus(null);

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

      setStatus({ ok: true, seconds: took() });

    } catch (error) {

      setOutput(
        "Execution failed"
      );
      setStatus({ ok: false, seconds: took() });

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
      <PageHeader title="Code Editor" />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select value={language} onChange={(e) => changeLanguage(e.target.value)} aria-label="Language" className="field w-auto">
          {runnable.map(([name, id]) => (
            <option key={id} value={id}>{name}</option>
          ))}
          {/* A saved snippet can be in a language that can't be run. */}
          {!runnableIds.includes(language) && <option value={language}>{languageNames[language]}</option>}
        </select>
        <button type="button" onClick={() => setPrefs(saveEditorPrefs({ theme: theme === "vs-dark" ? "light" : "vs-dark" }))} aria-label={`Editor theme: ${theme === "vs-dark" ? "dark" : "light"}`} className="btn btn-secondary">
          {theme === "vs-dark" ? <Moon size={15} /> : <Sun size={15} />}
        </button>
        <select value={prefs.fontSize} onChange={(event) => setPrefs(saveEditorPrefs({ fontSize: Number(event.target.value) }))} aria-label="Font size" className="field w-auto">
          {FONT_SIZES.map((size) => <option key={size} value={size}>{size} px</option>)}
        </select>
        <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
          <SnippetSaver opened={opened} language={language} code={code} />
        </div>
        <button type="button" onClick={runCode} disabled={loading} className="btn btn-primary">
          <Play size={15} />
          {loading ? "Running..." : "Run code"}
        </button>
      </div>

      <div
        style={{ "--output": `${outputWidth}px` }}
        className="flex flex-col gap-3 xl:h-[calc(100dvh-128px)] xl:min-h-[420px] xl:flex-row xl:gap-0"
      >
        <section aria-label="Your code" className="panel flex h-[60vh] min-w-0 flex-col overflow-hidden xl:h-auto xl:flex-1">
          <div className="min-h-0 flex-1">
          <Editor
            height="100%"
            onMount={handleMount}
            language={language}
            theme={theme}
            value={code}
            onChange={(value) => setCode(value || "")}
            options={{
              fontSize: prefs.fontSize,
              minimap: { enabled: false },
              wordWrap: prefs.wordWrap,
              scrollBeyondLastLine: false,
              automaticLayout: true,
              padding: { top: 12 },
            }}
          />
          </div>
          <div className="flex shrink-0 gap-4 border-t border-line px-3 py-1 text-xs text-subtle">
            <span>{languageNames[language] || language}</span>
            <span>Ln {cursor.line}, Col {cursor.column}</span>
            <span>{lineCount} {lineCount === 1 ? "line" : "lines"}</span>
          </div>
        </section>

        <Resizer label="Resize the console" edge="right" width={outputWidth} onChange={setOutputWidth} min={260} max={900} className="hidden xl:flex" />

        <section aria-label="Console output" className="panel flex h-60 min-w-0 flex-col overflow-hidden xl:h-auto xl:w-[var(--output)] xl:max-w-[60%] xl:shrink-0">
          <h2 className="flex items-center gap-2 border-b border-line px-3 py-2 text-xs font-semibold text-muted">
            <Terminal size={14} />
            Console
            {status && !loading && (
              <span role="status" className={`font-normal ${status.ok ? "text-success" : "text-danger"}`}>
                {status.ok ? "Finished" : "Failed"} in {status.seconds} s
              </span>
            )}
            <span className="ml-auto flex gap-1">
              <button type="button" onClick={copyOutput} disabled={!output} aria-label="Copy output" title="Copy output" className="cursor-pointer rounded p-1 text-muted hover:bg-hover hover:text-fg disabled:cursor-default disabled:opacity-40"><Copy size={14} /></button>
              <button type="button" onClick={() => { setOutput(""); setStatus(null); }} disabled={!output} aria-label="Clear output" title="Clear output" className="cursor-pointer rounded p-1 text-muted hover:bg-hover hover:text-fg disabled:cursor-default disabled:opacity-40"><Eraser size={14} /></button>
            </span>
          </h2>
          <div className="min-h-0 flex-1 overflow-auto bg-canvas p-3 font-mono text-[13px] text-fg">
            {loading ? (
              <p role="status" className="text-muted">Running code...</p>
            ) : (
              <pre data-testid="console-output" className="whitespace-pre-wrap break-words">{output || "Run code to see output"}</pre>
            )}
          </div>
        </section>
      </div>
    </MainLayout>
  );
}

export default CodeEditor;