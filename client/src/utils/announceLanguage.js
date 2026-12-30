import toast from "react-hot-toast";

import { languageNames, languageToSwitchTo } from "./detectLanguage";

// Switches the picker to match the code and tells the user. `allowed` limits the choices.
export function autoSelectLanguage(code, current, select, allowed = Object.keys(languageNames)) {
  const next = languageToSwitchTo(code, current);
  if (!next || !allowed.includes(next)) return current;

  select(next);
  toast.success(`Language set to ${languageNames[next]}`, { id: "language" });
  return next;
}

// For Monaco's onMount. The handler lives as long as the editor, so it reads the
// current language through the state setter instead of a captured value.
export const detectOnEditorPaste = (setLanguage, allowed) => (editor) => {
  editor.onDidPaste(() => {
    setLanguage((current) => {
      const next = languageToSwitchTo(editor.getValue(), current);
      if (!next || (allowed && !allowed.includes(next))) return current;

      toast.success(`Language set to ${languageNames[next]}`, { id: "language" });
      return next;
    });
  });
};
