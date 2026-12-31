import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import {
  Activity,
  ArrowUpRight,
  Brain,
  Bug,
  Code2,
  Download,
  FileText,
  Gauge,
  Upload,
} from "lucide-react";

import { Link, useLocation } from "react-router-dom";

import api from "../api/api";
import MainLayout from "../layouts/MainLayout";
import Logo from "../components/ui/Logo";
import ReviewOutput from "../components/ReviewOutput";
import ScoreCard from "../components/ScoreCard";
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
      className={`flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-2 text-sm font-medium transition ${
        selected
          ? "border-violet-400 bg-violet-500/20 text-white"
          : "border-white/10 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white"
      }`}
    >
      <Icon size={16} />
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
      <div className="grid min-h-0 xl:h-[calc(100dvh-80px)] gap-5 xl:grid-cols-[minmax(0,1.04fr)_minmax(420px,0.96fr)] xl:overflow-hidden">
        <motion.section
          initial={{ opacity: 0, x: -14 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex min-h-0 flex-col overflow-hidden panel"
        >
          <div className="border-b border-white/10 p-4">
            <div className="flex flex-col gap-4 2xl:flex-row 2xl:items-start 2xl:justify-between">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white">AI Code Review</h1>
                <p className="mt-1 max-w-xl text-sm text-slate-400">
                  {selectedMode?.hint}
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={exportPdf}
                  className="btn btn-secondary whitespace-nowrap"
                >
                  <Download size={16} />
                  Export
                </button>
                <button
                  type="button"
                  onClick={analyzeCode}
                  disabled={loading}
                  className="btn btn-primary whitespace-nowrap"
                >
                  {loading ? (
                    <Activity size={17} className="animate-pulse" />
                  ) : (
                    <Logo size={16} mono />
                  )}
                  {loading ? "Analyzing" : actionLabel}
                </button>
              </div>
            </div>

            <div className="mt-4 grid gap-3 lg:grid-cols-[140px_1fr]">
              <select
                value={language}
                onChange={(event) => setLanguage(event.target.value)}
                className="h-10 rounded-xl border border-white/10 bg-white/[0.06] px-3 text-sm font-medium text-slate-200 outline-none transition focus:border-violet-400/50"
              >
                {languages.map((item) => (
                  <option key={item} value={item} className="bg-slate-950">
                    {item.toUpperCase()}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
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
            </div>

            <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_220px]">
              <textarea
                value={problemStatement}
                onChange={(event) => setProblemStatement(event.target.value)}
                rows={2}
                aria-label="Notes for the AI"
                maxLength={2000}
                placeholder="Optional: anything the AI should focus on"
                className="resize-none rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-sm leading-6 text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-violet-400/50"
              />

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-white/[0.04] px-3 text-sm font-medium text-slate-300 transition hover:bg-white/10">
                <Upload size={17} />
                <span className="max-w-36 truncate">
                  {file?.name || "Upload file"}
                </span>
                <input
                  type="file"
                    accept=".js,.jsx,.ts,.tsx,.py,.java,.cpp,.c,.go,.rs,.php"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>
          </div>

          <div className="min-h-[460px] flex-1">
            <Editor
              height="100%"
              onMount={handleMount}
              language={language}
              theme={getEditorPrefs().theme}
              value={code}
              onChange={(value) => setCode(value || "")}
              options={{
                fontSize: getEditorPrefs().fontSize,
                minimap: {
                  enabled: false,
                },
                padding: {
                  top: 16,
                },
                scrollBeyondLastLine: false, automaticLayout: true,
                wordWrap: getEditorPrefs().wordWrap,
              }}
            />
          </div>
        </motion.section>

        <motion.section
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex min-h-0 flex-col overflow-hidden panel"
        >
          <div className="flex items-center justify-between border-b border-white/10 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.07] text-indigo-300">
                <Code2 size={20} />
              </div>

              <div>
                <h2 className="text-lg font-semibold text-white">
                  AI Analysis
                </h2>
                <p className="text-xs text-slate-500">
                  Structured markdown report
                </p>
              </div>
            </div>
          </div>

          <div
            id="pdf-content"
            className="min-h-[460px] flex-1 overflow-auto bg-canvas p-5"
          >
            {loading ? (
              <div className="flex h-full flex-col items-center justify-center py-24 text-center">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/10 border-t-violet-400" />
                <p className="mt-5 text-sm text-slate-400">
                  AI is analyzing your code...
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {result && (
                  <>
                    <ScoreCard report={result.report} />
                    <Link to={`/report/${result.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-violet-300 hover:text-white">
                      Open full report to share it
                      <ArrowUpRight size={15} />
                    </Link>
                  </>
                )}
              <ReviewOutput
                review={
                  review ||
                  `Paste your code and press ${actionLabel}. ${selectedMode?.hint}`
                }
              />
              </div>
            )}
          </div>
        </motion.section>
      </div>
    </MainLayout>
  );
}

export default Reviewer;
