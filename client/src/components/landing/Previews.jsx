import { Check, ChevronDown, FileCode, Folder, TriangleAlert } from "lucide-react";

// Small, static pictures of the product for the public pages. All of it is made-up sample data.

const tones = {
  plain: "text-fg",
  dim: "text-subtle",
  add: "bg-success/10 text-success",
  remove: "bg-danger/10 text-danger",
  mark: "bg-accent-strong/20 text-fg",
};

export function Code({ lines, start = 1, className = "" }) {
  return (
    <pre className={`overflow-hidden py-2 font-mono text-xs leading-5 ${className}`}>
      {lines.map(([code, tone = "plain"], index) => (
        <div key={index} className={`flex px-3 ${tones[tone]}`}>
          <span aria-hidden="true" className="w-7 shrink-0 select-none text-subtle">{start + index}</span>
          <code className="truncate whitespace-pre">{code || " "}</code>
        </div>
      ))}
    </pre>
  );
}

const tree = [
  [0, "src", true],
  [1, "routes", true],
  [2, "orders.js"],
  [1, "services", true],
  [2, "cart.js", false, true],
  [2, "payment.js"],
  [1, "server.js"],
  [0, "package.json"],
];

export function Tree({ className = "" }) {
  return (
    <ul className={`space-y-0.5 p-2 text-xs ${className}`}>
      {tree.map(([depth, name, folder, active]) => (
        <li key={name} style={{ paddingLeft: depth * 12 + 4 }} className={`flex items-center gap-1.5 rounded py-1 ${active ? "bg-accent-fill/20 text-fg" : "text-muted"}`}>
          {folder ? <ChevronDown size={12} /> : <span className="w-3" />}
          {folder ? <Folder size={13} /> : <FileCode size={13} />}
          <span className="truncate">{name}</span>
        </li>
      ))}
    </ul>
  );
}

const cart = [
  ["export function total(items) {"],
  ["  let sum = 0;"],
  ["  for (const item of items) {", "mark"],
  ["    sum += item.price * item.qty;", "mark"],
  ["  }", "mark"],
  ["  return Math.round(sum * 100) / 100;"],
  ["}"],
];

export function Citation({ children }) {
  return <span className="inline-block rounded-md border border-accent-strong/40 bg-accent-strong/10 px-1.5 py-0.5 font-mono text-[11px] text-accent">{children}</span>;
}

// The hero picture: the project workspace, with an answer that points back at the code.
export function Workspace() {
  return (
    <figure className="overflow-hidden rounded-xl border border-line-strong bg-surface text-left shadow-2xl shadow-black/60">
      <figcaption className="flex items-center justify-between gap-3 border-b border-line px-3 py-2 text-xs text-muted">
        <span className="truncate font-mono">shop-api · main</span>
        <span className="shrink-0 text-subtle">Illustrative sample</span>
      </figcaption>
      <div className="grid md:grid-cols-[170px_minmax(0,1fr)_260px]">
        <Tree className="hidden border-r border-line bg-sidebar md:block" />
        <div className="min-w-0 bg-canvas">
          <p className="border-b border-line px-3 py-1.5 font-mono text-xs text-muted">src/services/cart.js</p>
          <Code lines={cart} />
        </div>
        <div className="space-y-3 border-t border-line p-3 text-xs leading-5 md:border-l md:border-t-0">
          <p className="rounded-lg bg-raised px-2.5 py-2 text-fg">Where is the order total worked out?</p>
          <p className="text-muted">
            <span className="text-fg">total()</span> adds price × quantity for each item, then rounds to two decimals.
          </p>
          <p><Citation>src/services/cart.js:3-5</Citation></p>
        </div>
      </div>
    </figure>
  );
}

const previews = {
  review: () => (
    <div className="space-y-2 p-3 text-xs">
      <p className="flex gap-2 text-muted"><TriangleAlert size={14} className="shrink-0 text-warning" />Line 2: user input is joined into the SQL text.</p>
      <Code className="rounded-md border border-line bg-canvas" lines={[['db.run("… name = \'" + name + "\'")', "remove"], ['db.run("… name = ?", [name])', "add"]]} />
    </div>
  ),
  error: () => (
    <div className="space-y-2 p-3 text-xs">
      <p className="truncate rounded-md border border-danger/40 bg-danger/10 px-2.5 py-1.5 font-mono text-danger">ZeroDivisionError: division by zero</p>
      <p className="text-muted"><span className="text-fg">Cause:</span> divide() is called with b = 0. Check it before dividing.</p>
    </div>
  ),
  chat: () => (
    <div className="space-y-2 p-3 text-xs">
      <p className="ml-auto w-fit rounded-lg bg-raised px-2.5 py-1.5 text-fg">What calls total()?</p>
      <p className="text-muted">The checkout route does. <Citation>routes/orders.js:12-14</Citation></p>
    </div>
  ),
  refactor: () => <Code lines={[["function calc(a, b, c) {", "remove"], ["const operations = { add, sub };", "add"], ["const calc = (a, b, op) =>", "add"], ["  operations[op](a, b);", "add"]]} />,
  translate: () => (
    <div className="grid grid-cols-2 divide-x divide-line">
      <Code lines={[["def sq(n):", "dim"], ["  return n*n"]]} />
      <Code lines={[["int sq(int n) {", "dim"], ["  return n*n; }"]]} />
    </div>
  ),
  complexity: () => (
    <div className="p-3 text-xs">
      <p className="font-mono text-fg">Time O(n²) · Space O(1)</p>
      <div className="mt-3 flex h-12 items-end gap-1.5" aria-hidden="true">
        {[8, 14, 26, 44, 68, 100].map((height) => <span key={height} style={{ height: `${height}%` }} className="flex-1 rounded-t bg-accent-strong/60" />)}
      </div>
    </div>
  ),
  architecture: () => (
    <svg viewBox="0 0 300 90" className="w-full p-3" aria-hidden="true">
      <path d="M72 45H114M186 38L228 22M186 52L228 68" stroke="var(--color-line-strong)" strokeWidth="1.5" fill="none" />
      {[[6, 32, "routes"], [114, 32, "services"], [228, 8, "models"], [228, 58, "utils"]].map(([x, y, name]) => (
        <g key={name}>
          <rect x={x} y={y} width="66" height="26" rx="6" fill="var(--color-raised)" stroke="var(--color-line-strong)" />
          <text x={x + 33} y={y + 17} textAnchor="middle" fontSize="11" fill="var(--color-fg)">{name}</text>
        </g>
      ))}
    </svg>
  ),
  docs: () => (
    <div className="space-y-1.5 p-3 text-xs">
      <p className="font-semibold text-fg">API routes</p>
      {["GET /api/orders", "POST /api/orders", "DELETE /api/orders/:id"].map((route) => <p key={route} className="font-mono text-muted">{route}</p>)}
    </div>
  ),
  pulls: () => (
    <div className="space-y-2 p-3 text-xs">
      <p className="text-fg">#14 Apply discount codes</p>
      <p className="font-mono text-muted"><span className="text-success">+42</span> <span className="text-danger">−7</span> · cart.js</p>
      <p className="flex items-center gap-2 text-muted"><Check size={14} className="text-success" />Draft comments wait for your approval</p>
    </div>
  ),
  editor: () => (
    <div>
      <Code lines={[['console.log("Hello CodeMind");']]} />
      <p className="border-t border-line bg-canvas px-3 py-2 font-mono text-xs text-muted">Hello CodeMind</p>
    </div>
  ),
};

export function Preview({ name }) {
  return previews[name]();
}
