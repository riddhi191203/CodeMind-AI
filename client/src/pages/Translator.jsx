import { useState } from "react";
import Editor from "@monaco-editor/react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, ArrowUpRight, Copy } from "lucide-react";
import toast from "react-hot-toast";

import api from "../api/api";
import Markdown from "../components/Markdown";
import PageHeader from "../components/ui/PageHeader";
import MainLayout from "../layouts/MainLayout";
import { autoSelectLanguage, detectOnEditorPaste } from "../utils/announceLanguage";
import { languageNames } from "../utils/detectLanguage";
import { getEditorPrefs } from "../utils/editorPrefs";

const sample = `def is_palindrome(text):
    cleaned = [c.lower() for c in text if c.isalnum()]
    return cleaned == cleaned[::-1]

print(is_palindrome("A man, a plan, a canal: Panama"))`;

const editorOptions = {
  ...getEditorPrefs(),
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  automaticLayout: true,
  padding: { top: 12 },
};

function LanguagePicker({ label, value, onChange }) {
  return (
    <label className="flex items-center gap-3 text-sm font-medium text-slate-300">
      {label}
      <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className="field w-auto">
        {Object.entries(languageNames).map(([id, name]) => (
          <option key={id} value={id}>{name}</option>
        ))}
      </select>
    </label>
  );
}

function Translator() {
  const [code, setCode] = useState(sample);
  const [from, setFrom] = useState("python");
  const [to, setTo] = useState("javascript");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const translate = async () => {
    if (!code.trim()) return toast.error("Add some code first");

    const source = autoSelectLanguage(code, from, setFrom);
    if (source === to) return toast.error("Choose two different languages");

    try {
      setLoading(true);
      const { data } = await api.post("/api/review/translate", { code, language: source, targetLanguage: to });
      setResult({ code: data.translatedCode, notes: data.notes, id: data.reviewId, language: to });
    } catch (error) {
      toast.error(error.response?.data?.message || "Translation failed");
    } finally {
      setLoading(false);
    }
  };

  // Carries the translation back to the left so it can be converted again.
  const swap = () => {
    setFrom(to);
    setTo(from);
    if (result?.language === to) setCode(result.code);
    setResult(null);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.code);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <MainLayout>
      <PageHeader title="Code Translator" subtitle="Convert code from one language to another.">
        <button type="button" onClick={translate} disabled={loading} className="btn btn-primary">
          <ArrowLeftRight size={16} />
          {loading ? "Translating..." : "Translate"}
        </button>
      </PageHeader>

      <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <section className="panel overflow-hidden">
          <div className="flex min-h-16 items-center border-b border-white/10 px-4">
            <LanguagePicker label="From" value={from} onChange={setFrom} />
          </div>
          <Editor height="55vh" language={from} theme={getEditorPrefs().theme} value={code} onChange={(value) => setCode(value || "")} onMount={detectOnEditorPaste(setFrom)} options={editorOptions} />
        </section>

        <button type="button" onClick={swap} disabled={loading} aria-label="Swap languages" className="btn btn-secondary mx-auto xl:mt-3">
          <ArrowLeftRight size={16} />
        </button>

        <section className="panel overflow-hidden">
          <div className="flex min-h-16 items-center justify-between gap-3 border-b border-white/10 px-4">
            <LanguagePicker label="To" value={to} onChange={setTo} />
            <button type="button" onClick={copy} disabled={!result} className="btn btn-secondary">
              <Copy size={15} />
              Copy
            </button>
          </div>
          <Editor
            height="55vh"
            language={result?.language || to}
            theme={getEditorPrefs().theme}
            value={loading ? "" : result?.code || ""}
            options={{ ...editorOptions, readOnly: true }}
          />
        </section>
      </div>

      {result && (
        <section className="panel mt-4 p-5 text-slate-300">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold text-white">Things to check</h2>
            <Link to={`/report/${result.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-violet-300 hover:text-white">
              Open saved report
              <ArrowUpRight size={15} />
            </Link>
          </div>
          <Markdown>{result.notes || "No notes. Run the code to confirm it behaves the same."}</Markdown>
        </section>
      )}
    </MainLayout>
  );
}

export default Translator;
