// How the code editors look. Kept in this browser only.
const KEY = "codemind-editor";

export const FONT_SIZES = [12, 14, 16, 18];
const defaults = { theme: "vs-dark", fontSize: 14, wordWrap: "on" };

export const getEditorPrefs = () => {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    // Unreadable or blocked storage means the defaults.
  }
  const prefs = { ...defaults, ...saved };
  return {
    theme: prefs.theme === "light" ? "light" : defaults.theme,
    fontSize: FONT_SIZES.includes(prefs.fontSize) ? prefs.fontSize : defaults.fontSize,
    wordWrap: prefs.wordWrap === "off" ? "off" : defaults.wordWrap,
  };
};

export const saveEditorPrefs = (changes) => {
  const prefs = { ...getEditorPrefs(), ...changes };
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // The choice then lasts only for this page.
  }
  return prefs;
};
