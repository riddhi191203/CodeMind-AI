import { useRef } from "react";

// `tabs` is a list of [key, label]. Arrow keys move between them.
function Tabs({ tabs, value, onChange, label }) {
  const list = useRef(null);

  const move = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (tabs.findIndex(([key]) => key === value) + step + tabs.length) % tabs.length;
    onChange(tabs[next][0]);
    list.current.children[next].focus();
  };

  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={move} className="flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map(([key, text]) => (
        <button
          key={key}
          type="button"
          role="tab"
          aria-selected={value === key}
          tabIndex={value === key ? 0 : -1}
          onClick={() => onChange(key)}
          className={`shrink-0 cursor-pointer border-b-2 px-3 py-2 text-sm font-medium ${value === key ? "border-accent text-fg" : "border-transparent text-muted hover:text-fg"}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export default Tabs;
