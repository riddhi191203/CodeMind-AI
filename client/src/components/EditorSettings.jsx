import { useState } from "react";

import { FONT_SIZES, getEditorPrefs, saveEditorPrefs } from "../utils/editorPrefs";

const choices = [
  ["theme", "Theme", [["vs-dark", "Dark"], ["light", "Light"]]],
  ["fontSize", "Font size", FONT_SIZES.map((size) => [size, `${size} px`])],
  ["wordWrap", "Long lines", [["on", "Wrap"], ["off", "Scroll"]]],
];

function EditorSettings() {
  const [prefs, setPrefs] = useState(getEditorPrefs);

  return (
    <div className="space-y-4">
      {choices.map(([key, label, options]) => (
        <label key={key} className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-300">{label}</span>
          <select
            value={prefs[key]}
            onChange={(event) => setPrefs(saveEditorPrefs({ [key]: key === "fontSize" ? Number(event.target.value) : event.target.value }))}
            className="field"
          >
            {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </select>
        </label>
      ))}
    </div>
  );
}

export default EditorSettings;
