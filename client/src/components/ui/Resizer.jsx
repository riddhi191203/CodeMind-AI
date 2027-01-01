import { useRef } from "react";

// The handle between two panes. `edge` is the side of the handle the sized pane is on.
function Resizer({ label, width, onChange, edge, min = 200, max = 800, className = "" }) {
  const start = useRef(null);
  const direction = edge === "left" ? 1 : -1;
  const set = (next) => onChange(Math.round(Math.min(max, Math.max(min, next))));

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      tabIndex={0}
      onPointerDown={(event) => {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = { x: event.clientX, width };
      }}
      onPointerMove={(event) => {
        if (start.current) set(start.current.width + direction * (event.clientX - start.current.x));
      }}
      onLostPointerCapture={() => (start.current = null)}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -20, ArrowRight: 20 }[event.key];
        if (!step) return;
        event.preventDefault();
        set(width + direction * step);
      }}
      className={`group w-3 shrink-0 cursor-col-resize touch-none justify-center ${className}`}
    >
      <span className="h-full w-px bg-transparent group-hover:bg-accent group-focus-visible:bg-accent" />
    </div>
  );
}

export default Resizer;
