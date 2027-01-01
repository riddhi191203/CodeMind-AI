import Editor from "@monaco-editor/react";

import { detectOnEditorPaste } from "../../utils/announceLanguage";
import { getEditorPrefs } from "../../utils/editorPrefs";

// A labelled code editor. `setLanguage` turns on language detection when code is pasted.
function CodeInput({ label, value, onChange, language = "plaintext", setLanguage, readOnly = false, className = "min-h-48 flex-1" }) {
  const prefs = getEditorPrefs();

  return (
    <div className={`flex min-w-0 flex-col ${className}`}>
      <p className="border-b border-line px-3 py-1.5 text-xs font-medium text-muted">{label}</p>
      <div className="min-h-0 flex-1">
        <Editor
          height="100%"
          language={language}
          theme={prefs.theme}
          value={value}
          onChange={(next) => onChange?.(next || "")}
          onMount={setLanguage ? detectOnEditorPaste(setLanguage) : undefined}
          options={{
            ariaLabel: label,
            fontSize: prefs.fontSize,
            wordWrap: prefs.wordWrap,
            readOnly,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 8 },
          }}
        />
      </div>
    </div>
  );
}

export default CodeInput;
