import { useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Braces, FolderGit2, LogOut, Plus, Search } from "lucide-react";

import { AuthContext } from "../../context/auth-context";
import { PROJECTS_ENABLED } from "../../features";
import { listProjects } from "../../services/projects.api";
import { listSnippets } from "../../services/workspace.api";
import { allItems } from "./nav";

// Jump to a page, project or snippet. A native dialog keeps focus inside and closes on Escape.
function CommandPalette({ onClose }) {
  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);
  const dialog = useRef(null);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(0);
  const [projects, setProjects] = useState([]);
  const [snippets, setSnippets] = useState([]);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    // Extras only: the pages are listed whether or not these load.
    if (PROJECTS_ENABLED) listProjects().then(({ data }) => setProjects(data.projects || [])).catch(() => {});
    listSnippets().then(({ data }) => setSnippets(data.snippets || [])).catch(() => {});
  }, []);

  const go = (path, state) => () => navigate(path, { state });
  const commands = [
    ...allItems.map(([name, Icon, path]) => ({ group: "Go to", name, Icon, run: go(path) })),
    { group: "Actions", name: "New code review", Icon: Plus, run: go("/reviewer") },
    { group: "Actions", name: "New snippet", Icon: Plus, run: go("/editor") },
    { group: "Actions", name: "Sign out", Icon: LogOut, run: logout },
    ...projects.map((item) => ({ group: "Projects", name: item.name, Icon: FolderGit2, run: go(`/projects/${item.id}`) })),
    ...snippets.map((item) => ({ group: "Snippets", name: item.title, Icon: Braces, run: go("/snippets", { query: item.title }) })),
  ];
  const wanted = query.trim().toLowerCase();
  const found = commands.filter((item) => `${item.name} ${item.group}`.toLowerCase().includes(wanted));
  const current = Math.min(selected, found.length - 1);

  useEffect(() => {
    document.getElementById(`command-${current}`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const choose = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && found.length) {
      event.preventDefault();
      setSelected((current + step + found.length) % found.length);
    }
    if (event.key === "Enter" && found[current]) {
      event.preventDefault();
      choose(found[current]);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-label="Search and commands"
      onClose={onClose}
      // A click on the backdrop lands on the dialog itself.
      onClick={(event) => event.target === dialog.current && onClose()}
      className="mx-auto mt-[12vh] w-[min(34rem,calc(100vw-2rem))] rounded-xl border border-line-strong bg-surface p-0 text-fg shadow-2xl shadow-black/60"
    >
      <div className="flex items-center gap-2 border-b border-line px-3">
        <Search size={16} className="shrink-0 text-subtle" />
        <input
          autoFocus
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setSelected(0);
          }}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded="true"
          aria-controls="commands"
          aria-activedescendant={found.length ? `command-${current}` : undefined}
          aria-label="Search pages, projects and snippets"
          placeholder="Search pages, projects and snippets"
          className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-subtle"
        />
      </div>
      <ul id="commands" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-auto p-1.5">
        {found.map((item, index) => (
          <li key={`${item.group}-${item.name}-${index}`} role="presentation">
            {item.group !== found[index - 1]?.group && <p className="px-2.5 pb-1 pt-2 text-xs text-subtle">{item.group}</p>}
            <button
              type="button"
              tabIndex={-1}
              id={`command-${index}`}
              role="option"
              aria-selected={index === current}
              onMouseMove={() => setSelected(index)}
              onClick={() => choose(item)}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm ${index === current ? "bg-hover text-fg" : "text-muted"}`}
            >
              <item.Icon size={15} className="shrink-0" />
              <span className="truncate">{item.name}</span>
            </button>
          </li>
        ))}
        {!found.length && <li className="px-2.5 py-6 text-center text-sm text-muted">Nothing matches “{query}”.</li>}
      </ul>
    </dialog>
  );
}

export default CommandPalette;
