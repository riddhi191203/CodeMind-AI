import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Folder as FolderIcon, FolderOpen, Search } from "lucide-react";

import { fileIcon } from "../../utils/fileIcons";
import { buildTree } from "../../utils/fileTree";

const rowClass = "flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-sm hover:bg-hover";

function FileRow({ file, label, depth, selected, onSelect }) {
  const active = selected === file.path;
  const { Icon, color } = fileIcon(file.path);
  return (
    <button
      type="button"
      onClick={() => onSelect(file.path)}
      data-row={depth}
      aria-current={active ? "true" : undefined}
      title={file.path}
      style={{ paddingLeft: depth * 12 + 8 }}
      className={`${rowClass} ${active ? "bg-accent-strong/15 text-fg" : "text-fg"}`}
    >
      <Icon size={14} className={`ml-[18px] shrink-0 ${color}`} />
      <span className="truncate">{label}</span>
    </button>
  );
}

// A folder's contents are only drawn once it has been opened.
function Folder({ node, depth, selected, onSelect }) {
  const [open, setOpen] = useState(depth === 0);
  const Arrow = open ? ChevronDown : ChevronRight;

  return (
    <div>
      <button type="button" data-row={depth} onClick={() => setOpen(!open)} aria-expanded={open} style={{ paddingLeft: depth * 12 + 8 }} className={`${rowClass} text-fg`}>
        <Arrow size={14} className="shrink-0 text-subtle" />
        {open ? <FolderOpen size={14} className="shrink-0 text-accent" /> : <FolderIcon size={14} className="shrink-0 text-accent" />}
        <span className="truncate font-medium">{node.name}</span>
      </button>
      {open && <Entries node={node} depth={depth + 1} selected={selected} onSelect={onSelect} />}
    </div>
  );
}

function Entries({ node, depth, selected, onSelect }) {
  return (
    <>
      {node.folders.map((folder) => (
        <Folder key={folder.path} node={folder} depth={depth} selected={selected} onSelect={onSelect} />
      ))}
      {node.files.map((file) => (
        <FileRow key={file.path} file={file} label={file.name} depth={depth} selected={selected} onSelect={onSelect} />
      ))}
    </>
  );
}

// Arrow keys move through the rows; right and left open and close folders.
const moveThroughTree = (event) => {
  const rows = [...event.currentTarget.querySelectorAll("[data-row]")];
  const index = rows.indexOf(event.target);
  if (index < 0) return;

  const row = rows[index];
  const expanded = row.getAttribute("aria-expanded");
  let next = null;
  if (event.key === "ArrowDown") next = rows[index + 1];
  else if (event.key === "ArrowUp") next = rows[index - 1];
  else if (event.key === "Home") next = rows[0];
  else if (event.key === "End") next = rows.at(-1);
  else if (event.key === "ArrowRight") {
    if (expanded === "false") row.click();
    else if (expanded === "true") next = rows[index + 1];
  } else if (event.key === "ArrowLeft") {
    if (expanded === "true") row.click();
    else next = rows.slice(0, index).findLast((item) => Number(item.dataset.row) < Number(row.dataset.row));
  } else return;

  event.preventDefault();
  next?.focus();
};

function FileTree({ files, selected, onSelect }) {
  const [filter, setFilter] = useState("");
  const tree = useMemo(() => buildTree(files), [files]);
  const query = filter.trim().toLowerCase();
  const matches = query ? files.filter((file) => file.path.toLowerCase().includes(query)).slice(0, 200) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative border-b border-line p-2">
        <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-subtle" />
        <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Find a file" aria-label="Find a file" className="field pl-9" />
      </div>
      <div onKeyDown={moveThroughTree} className="min-h-0 flex-1 overflow-auto p-2">
        {matches ? (
          matches.length ? (
            matches.map((file) => <FileRow key={file.path} file={file} label={file.path} depth={0} selected={selected} onSelect={onSelect} />)
          ) : (
            <p className="p-2 text-sm text-subtle">No file matches.</p>
          )
        ) : (
          <Entries node={tree} depth={0} selected={selected} onSelect={onSelect} />
        )}
      </div>
    </div>
  );
}

export default FileTree;
