import { useState } from "react";

// A layout choice (a pane's width, or whether it is open) kept in this browser.
export function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (typeof saved === typeof initial) return saved;
    } catch {
      // Unreadable or blocked storage means the default.
    }
    return initial;
  });

  const save = (next) => {
    setValue(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // The choice then lasts only for this page.
    }
  };

  return [value, save];
}
