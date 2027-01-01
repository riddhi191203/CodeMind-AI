import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import toast from "react-hot-toast";
import {
  Activity,
  ArrowUpRight,
  Brain,
  Bug,
  Download,
  FileText,
  Gauge,
  SlidersHorizontal,
  Upload,
} from "lucide-react";

import { Link, useLocation } from "react-router-dom";

import api from "../api/api";
import MainLayout from "../layouts/MainLayout";
import Logo from "../components/ui/Logo";
import ReviewOutput from "../components/ReviewOutput";
import ScoreCard from "../components/ScoreCard";
import PageHeader from "../components/ui/PageHeader";
import Resizer from "../components/ui/Resizer";
import { useStored } from "../utils/useStored";
import { extensions } from "../utils/report";
import { autoSelectLanguage, detectOnEditorPaste } from "../utils/announceLanguage";
import { getEditorPrefs } from "../utils/editorPrefs";

const languages = [
  "javascript",
  "typescript",
  "python",
  "java",
  "cpp",
  "c",
  "go",
  "rust",
  "php",
];

const analysisModes = [
  {
    value: "review",
    hint: "Quality score, issues and security risks. Your code is not rewritten.",
    label: "Review",
    icon: FileText,
  },
  {
    value: "bugfix",
    hint: "Finds real bugs and returns corrected code.",
    label: "Bug Fix",
    icon: Bug,
  },
  {
    value: "explain",
    hint: "Walks through what the code does in plain words.",
    label: "Explain",
    icon: Brain,
  },
  {
    value: "optimize",
    hint: "Makes it faster or lighter and shows the new code.",
    label: "Optimize",
    icon: Gauge,
  },
];

function ModeButton({ mode, selected, onClick }) {
  const Icon = mode.icon;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`btn ${selected ? "border-accent bg-raised text-fg" : "btn-secondary text-muted"}`}
    >
      <Icon size={15} />
      {mode.label}
    </button>
  );
}

function Reviewer() {
  // Filled in when a file is sent here from a project.
  const { state } = useLocation();
  const [code, setCode] = useState(state?.code || "");
  const [review, setReview] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [language, setLanguage] = useState(state?.language || "javascript");
  const [mode, setMode] = useState("review");
  const [file, setFile] = useState(null);
  const [problemStatement, setProblemStatement] = useState("");
  const [options, setOptions] = useState(false);
  const [resultWidth, setResultWidth] = useStored("codemind-review-width", 420);

  const selectedMode = useMemo(
    () => analysisModes.find((item) => item.value === mode),
    [mode]
  );

  const actionLabel =
    selectedMode?.label === "Review"
      ? "Review Code"
      : `${selectedMode?.label} Code`;

  const analyzeCode = async () => {
    if (!code.trim() && !file) {
      toast.error("Add code or upload a file first");
      return;
    }

    // Typed code gets the same check as pasted code.
    const target = autoSelectLanguage(code, language, setLanguage);

    try {
      setLoading(true);

      const formData = new FormData();
      formData.append("language", target);
      formData.append("mode", mode);
      formData.append("problemStatement", problemStatement);
      formData.append("code", code);

      if (file) formData.append("file", file);

      const { data } = await api.post("/api/review/analyze", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      setReview(data.review);
      setResult({ report: data.report, id: data.reviewId });
      toast.success("AI review generated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleMount = detectOnEditorPaste(setLanguage);

  const exportPdf = async () => {
    if (!review) {
      toast.error("Generate review first");
      return;
    }

    toast.loading("Generating PDF...", { id: "pdf" });

    try {
      const { default: html2pdf } = await import("html2pdf.js");

      const container = document.createElement("div");
      container.style.cssText =
        "padding:40px;width:700px;background:#fff;color:#000;font-family:Arial,sans-serif;line-height:1.7";

      const title = document.createElement("h1");
      title.style.fontSize = "28px";
      title.textContent = "CodeMind AI Report";

      // textContent, never innerHTML: the report quotes user code verbatim.
      const body = document.createElement("pre");
      body.style.cssText = "white-space:pre-wrap;word-wrap:break-word;font-size:13px";
      body.textContent = review.replace(/^#+ /gm, "").replace(/```\w*/g, "");

      container.append(title, body);

      await html2pdf()
        .from(container)
        .set({
          margin: 10,
          filename: "CodeMind-Report.pdf",
          image: { type: "jpeg", quality: 0.95 },
          html2canvas: { scale: 2 },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .save();

      toast.success("PDF exported", { id: "pdf" });
    } catch (error) {
      console.log(error);
      toast.error("Export failed", { id: "pdf" });
    }
  };

  const handleFileUpload = (event) => {
    const uploadedFile = event.target.files[0];
    setFile(uploadedFile);

    if (!uploadedFile) return;

    const reader = new FileReader();
    reader.onload = ({ target }) => setCode(target.result);
    reader.readAsText(uploadedFile);

    const extension = uploadedFile.name.split(".").pop().toLowerCase();
    const detected = languages.find((item) => extensions[item] === extension);
    if (detected) setLanguage(detected);
  };

  return (
    <MainLayout>
      <PageHeader title="Code Review" />

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <select value={language} onChange={(event) => setLanguage(event.target.value)} aria-label="Language" className="field w-auto">
          {languages.map((item) => (
            <option key={item} value={item}>{item.toUpperCase()}</option>
          ))}
        </select>
        <div role="group" aria-label="What to do" className="flex flex-wrap gap-1">
          {analysisModes.map((item) => (
            <ModeButton
              key={item.value}
              mode={item}
              selected={mode === item.value}
              onClick={() => {
                // The old output belongs to the old mode.
                if (mode !== item.value) {
                  setReview("");
                  setResult(null);
                }
                setMode(item.value);
              }}
            />
          ))}
        </div>
        <button type="button" onClick={() => setOptions(!options)} aria-expanded={options} className="btn btn-secondary">
          <SlidersHorizontal size={15} />
          Options
          {(file || problemStatement.trim()) && <span className="h-1.5 w-1.5 rounded-full bg-accent"><span className="sr-only">(in use)</span></span>}
        </button>
        <div className="flex gap-2 sm:ml-auto">
          <button type="button" onClick={exportPdf} className="btn btn-secondary">
            <Download size={15} />
            Export
          </button>
          <button type="button" onClick={analyzeCode} disabled={loading} className="btn btn-primary">
            {loading ? <Activity size={15} className="animate-pulse" /> : <Logo size={15} mono />}
            {loading ? "Analyzing" : actionLabel}
          </button>
        </div>
      </div>

      {/* Hidden, not removed, so a chosen file stays chosen. */}
      <div className={options ? "mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_240px]" : "hidden"}>
        <textarea
          value={problemStatement}
          onChange={(event) => setProblemStatement(event.target.value)}
          rows={2}
          aria-label="Notes for the AI"
          maxLength={2000}
          placeholder="Optional: anything the AI should focus on"
          className="field resize-y"
        />
        <label className="flex min-w-0 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-line-strong px-3 py-2 text-sm text-muted hover:bg-raised hover:text-fg focus-within:outline focus-within:outline-accent">
          <Upload size={15} className="shrink-0" />
          <span className="truncate">{file?.name || "Upload a code file"}</span>
          <input type="file" accept=".js,.jsx,.ts,.tsx,.py,.java,.cpp,.c,.go,.rs,.php" className="sr-only" onChange={handleFileUpload} />
        </label>
      </div>

      <div
        style={{ "--result": `${resultWidth}px` }}
        className="flex flex-col gap-3 xl:h-[calc(100dvh-128px)] xl:min-h-[420px] xl:flex-row xl:gap-0"
      >
        <section aria-label="Your code" className="panel h-[60vh] min-w-0 overflow-hidden py-px xl:h-auto xl:flex-1">
          <Editor
            height="100%"
            onMount={handleMount}
            language={language}
            theme={getEditorPrefs().theme}
            value={code}
            onChange={(value) => setCode(value || "")}
            options={{
              fontSize: getEditorPrefs().fontSize,
              minimap: { enabled: false },
              padding: { top: 12 },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              wordWrap: getEditorPrefs().wordWrap,
            }}
          />
        </section>

        <Resizer label="Resize the result" edge="right" width={resultWidth} onChange={setResultWidth} min={300} max={900} className="hidden xl:flex" />

        <section aria-label="Result" id="pdf-content" className="panel min-h-[240px] min-w-0 overflow-auto p-4 xl:w-[var(--result)] xl:max-w-[60%] xl:shrink-0">
          {loading ? (
            <p role="status" className="flex items-center gap-2 text-sm text-muted">
              <Activity size={15} className="animate-pulse" />
              AI is analyzing your code...
            </p>
          ) : review ? (
            <div className="space-y-4">
              {result && (
                <>
                  <ScoreCard report={result.report} />
                  <Link to={`/report/${result.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
                    Open full report to share it
                    <ArrowUpRight size={15} />
                  </Link>
                </>
              )}
              <ReviewOutput review={review} />
            </div>
          ) : (
            <p className="text-sm text-muted">Paste your code and press {actionLabel}. {selectedMode?.hint}</p>
          )}
        </section>
      </div>
    </MainLayout>
  );
}

export default Reviewer;
