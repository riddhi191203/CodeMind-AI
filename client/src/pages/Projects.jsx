import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FolderGit2, GitBranch, LayoutGrid, List, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import toast from "react-hot-toast";

import GitHubPanel from "../components/projects/GitHubPanel";
import PageHeader from "../components/ui/PageHeader";
import Dialog from "../components/ui/Dialog";
import EmptyState from "../components/ui/EmptyState";
import Skeleton from "../components/ui/Skeleton";
import MainLayout from "../layouts/MainLayout";
import { createProject, deleteProject, listProjects, renameProject } from "../services/projects.api";
import { useStored } from "../utils/useStored";

const message = (error, fallback) => error.response?.data?.message || fallback;

const statuses = {
  empty: ["No files yet", "bg-subtle"],
  queued: ["Waiting", "bg-warning"],
  processing: ["Processing", "bg-warning"],
  ready: ["Ready", "bg-success"],
  failed: ["Import failed", "bg-danger"],
};

const sorts = {
  updated: ["Last updated", (a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))],
  name: ["Name", (a, b) => a.name.localeCompare(b.name)],
  files: ["Most files", (a, b) => (b.fileCount || 0) - (a.fileCount || 0)],
};

const date = (value) => value && new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });

function ProjectItem({ project, grid, onRename, onDelete }) {
  const [label, dot] = statuses[project.indexStatus] || statuses.empty;
  const Source = project.github ? FolderGit2 : Upload;

  return (
    <li className={grid ? "panel flex flex-col gap-3 p-4" : "flex items-center gap-3 p-4"}>
      <Link to={`/projects/${project.id}`} className="group min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <Source size={15} className="shrink-0 text-accent" aria-hidden="true" />
          <span className="truncate font-semibold text-fg group-hover:text-accent">{project.name}</span>
        </p>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${dot}`} />{label}</span>
          <span>{project.github ? project.github.fullName : "ZIP upload"}</span>
          {project.github?.branch && <span className="flex items-center gap-1 font-mono"><GitBranch size={11} aria-hidden="true" />{project.github.branch}</span>}
          {project.fileCount > 0 && <span>{project.fileCount} files</span>}
          {project.updatedAt && <span>Updated {date(project.updatedAt)}</span>}
        </p>
      </Link>
      <div className={`flex shrink-0 gap-1 ${grid ? "justify-end border-t border-line pt-2" : ""}`}>
        <button type="button" onClick={onRename} aria-label={`Rename ${project.name}`} title="Rename" className="btn btn-secondary px-2"><Pencil size={14} /></button>
        <button type="button" onClick={onDelete} aria-label={`Delete ${project.name}`} title="Delete" className="btn btn-secondary px-2"><Trash2 size={14} /></button>
      </div>
    </li>
  );
}

function Projects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null);
  const [limit, setLimit] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useStored("codemind-projects-sort", "updated");
  const [grid, setGrid] = useStored("codemind-projects-grid", false);
  // The rename or delete being confirmed.
  const [pending, setPending] = useState(null);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () =>
    listProjects()
      .then(({ data }) => {
        setLoadError("");
        setProjects(data.projects);
        setLimit(data.limit);
      })
      .catch((error) => setLoadError(message(error, "Failed to load projects")));

  useEffect(() => {
    load();
  }, []);

  const create = async (event) => {
    event.preventDefault();
    try {
      setCreating(true);
      const { data } = await createProject({ name });
      navigate(`/projects/${data.project.id}`);
    } catch (error) {
      toast.error(message(error, "Could not create the project"));
      setCreating(false);
    }
  };

  const ask = (type, project) => {
    setNewName(project.name);
    setPending({ type, project });
  };

  const confirm = async (event) => {
    event.preventDefault();
    const { type, project } = pending;
    try {
      setSaving(true);
      if (type === "delete") {
        await deleteProject(project.id);
        setProjects((items) => items.filter((item) => item.id !== project.id));
        toast.success("Project deleted");
      } else {
        await renameProject(project.id, newName.trim());
        setProjects((items) => items.map((item) => (item.id === project.id ? { ...item, name: newName.trim() } : item)));
        toast.success("Project renamed");
      }
      setPending(null);
    } catch (error) {
      toast.error(message(error, type === "delete" ? "Delete failed" : "Rename failed"));
    } finally {
      setSaving(false);
    }
  };

  const full = limit > 0 && projects?.length >= limit;
  const wanted = query.trim().toLowerCase();
  const shown = projects
    ?.filter((project) => `${project.name} ${project.github?.fullName || ""}`.toLowerCase().includes(wanted))
    .sort((sorts[sort] || sorts.updated)[1]);

  return (
    <MainLayout>
      <PageHeader title="Projects" subtitle="Import a codebase, then browse it and ask about it." />

      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required placeholder="New project name" aria-label="New project name" className="field min-w-0 flex-1 basis-60" />
        <button type="submit" disabled={creating || full} className="btn btn-primary">
          <Plus size={16} />
          {creating ? "Creating..." : "Create project"}
        </button>
      </form>
      <p className="mt-2 text-xs text-subtle">
        {full ? `You have the maximum of ${limit} projects. Delete one to add another.` : "Create a project, then upload a ZIP of your code inside it."}
        {limit > 0 && projects && ` ${projects.length} of ${limit} used.`}
      </p>

      <GitHubPanel full={full} />

      {loadError ? (
        <div role="alert" className="panel mt-6 flex flex-wrap items-center gap-3 p-4 text-sm text-danger">
          {loadError}
          <button type="button" onClick={load} className="btn btn-secondary">Try again</button>
        </div>
      ) : !projects ? (
        <Skeleton className="mt-6 h-40" />
      ) : projects.length === 0 ? (
        <EmptyState icon={FolderGit2} title="No projects yet" className="mt-6">Name one above, then upload a ZIP of your code.</EmptyState>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-subtle" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search projects" aria-label="Search projects" className="field pl-9" />
            </div>
            <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort projects" className="field w-auto">
              {Object.entries(sorts).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
            </select>
            <div role="group" aria-label="Layout" className="flex gap-1">
              {[[false, List, "List"], [true, LayoutGrid, "Grid"]].map(([value, Icon, label]) => (
                <button key={label} type="button" onClick={() => setGrid(value)} aria-pressed={grid === value} aria-label={`${label} view`} className={`btn px-2 ${grid === value ? "btn-primary" : "btn-secondary"}`}>
                  <Icon size={15} />
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="panel mt-3 p-6 text-center text-sm text-muted">No project matches “{query}”.</p>
          ) : (
            <ul className={grid ? "mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "panel mt-3 divide-y divide-line"}>
              {shown.map((project) => (
                <ProjectItem key={project.id} project={project} grid={grid} onRename={() => ask("rename", project)} onDelete={() => ask("delete", project)} />
              ))}
            </ul>
          )}
        </>
      )}

      {pending && (
        <Dialog title={pending.type === "delete" ? `Delete ${pending.project.name}?` : "Rename project"} onClose={() => setPending(null)}>
          <form onSubmit={confirm} className="mt-3">
            {pending.type === "delete" ? (
              <p className="text-sm text-muted">The project and everything imported into it are removed from CodeMind. This can't be undone.{pending.project.github && " The repository on GitHub is not touched."}</p>
            ) : (
              <input value={newName} onChange={(event) => setNewName(event.target.value)} maxLength={80} required autoFocus aria-label="Project name" className="field" />
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPending(null)} className="btn btn-secondary">Cancel</button>
              <button type="submit" disabled={saving || (pending.type === "rename" && !newName.trim())} className={`btn ${pending.type === "delete" ? "btn-danger" : "btn-primary"}`}>
                {pending.type === "delete" ? "Delete project" : "Save name"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </MainLayout>
  );
}

export default Projects;
