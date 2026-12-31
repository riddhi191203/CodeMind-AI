import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, File, Search } from "lucide-react";

import { buildTree } from "../../utils/fileTree";

const rowClass = "flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-sm hover:bg-white/5";

function FileRow({ file, label, depth, selected, onSelect }) {
  const active = selected === file.path;
  return (
    <button
      type="button"
      onClick={() => onSelect(file.path)}
      aria-current={active ? "true" : undefined}
      title={file.path}
      style={{ paddingLeft: depth * 12 + 8 }}
      className={`${rowClass} ${active ? "bg-violet-500/15 text-white" : "text-slate-300"}`}
    >
      <File size={14} className="shrink-0 text-slate-500" />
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
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} style={{ paddingLeft: depth * 12 + 8 }} className={`${rowClass} text-slate-200`}>
        <Arrow size={14} className="shrink-0 text-slate-500" />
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

function FileTree({ files, selected, onSelect }) {
  const [filter, setFilter] = useState("");
  const tree = useMemo(() => buildTree(files), [files]);
  const query = filter.trim().toLowerCase();
  const matches = query ? files.filter((file) => file.path.toLowerCase().includes(query)).slice(0, 200) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative border-b border-white/10 p-2">
        <Search size={14} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500" />
        <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Find a file" aria-label="Find a file" className="field pl-9" />
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-2">
        {matches ? (
          matches.length ? (
            matches.map((file) => <FileRow key={file.path} file={file} label={file.path} depth={0} selected={selected} onSelect={onSelect} />)
          ) : (
            <p className="p-2 text-sm text-slate-500">No file matches.</p>
          )
        ) : (
          <Entries node={tree} depth={0} selected={selected} onSelect={onSelect} />
        )}
      </div>
    </div>
  );
}

export default FileTree;
