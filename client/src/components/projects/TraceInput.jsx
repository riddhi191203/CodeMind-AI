import { useRef } from "react";

const REFERENCE = /((?:[\w@.-]+[/\\])*[\w@.-]+\.[a-z]{1,5}(?::\d+){1,2}|File "[^"]+", line \d+)/gi;

const colorLine = (line) => {
  if (/(error|exception|failed|traceback|panic)/i.test(line) && !/^\s+at /.test(line)) return "text-danger";
  return /^\s+at /.test(line) ? "text-muted" : "text-fg";
};

// A textarea with its text drawn, coloured, behind it. Both must wrap the same way.
const shared = "m-0 whitespace-pre-wrap break-words p-3 font-mono text-xs leading-5";

function TraceInput({ value, onChange, ...props }) {
  const backdrop = useRef(null);

  return (
    <div className="relative mt-2 overflow-hidden rounded-md border border-line-strong bg-canvas focus-within:border-accent">
      <pre ref={backdrop} aria-hidden="true" className={`${shared} pointer-events-none absolute inset-0 overflow-y-scroll`}>
        {value.split("\n").map((line, index) => (
          <span key={index} className={colorLine(line)}>
            {line.split(REFERENCE).map((part, at) => (at % 2 ? <span key={at} className="text-accent">{part}</span> : part))}
            {"\n"}
          </span>
        ))}
      </pre>
      <textarea
        {...props}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => (backdrop.current.scrollTop = event.target.scrollTop)}
        spellCheck="false"
        className={`${shared} relative block w-full resize-y overflow-y-scroll bg-transparent text-transparent caret-fg outline-none placeholder:text-subtle`}
      />
    </div>
  );
}

export default TraceInput;
