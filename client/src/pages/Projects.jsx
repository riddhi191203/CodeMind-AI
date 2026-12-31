import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FolderGit2, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

import GitHubPanel from "../components/projects/GitHubPanel";
import PageHeader from "../components/ui/PageHeader";
import MainLayout from "../layouts/MainLayout";
import { createProject, deleteProject, listProjects } from "../services/projects.api";

const message = (error, fallback) => error.response?.data?.message || fallback;

const statusLabel = { empty: "No files yet", queued: "Waiting", processing: "Processing", ready: "Ready", failed: "Upload failed" };

function Projects() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null);
  const [limit, setLimit] = useState(0);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    listProjects()
      .then(({ data }) => {
        setProjects(data.projects);
        setLimit(data.limit);
      })
      .catch((error) => {
        setProjects([]);
        toast.error(message(error, "Failed to load projects"));
      });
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

  const remove = async (id) => {
    try {
      await deleteProject(id);
      setProjects((items) => items.filter((item) => item.id !== id));
      toast.success("Project deleted");
    } catch (error) {
      toast.error(message(error, "Delete failed"));
    }
  };

  const full = limit > 0 && projects?.length >= limit;

  return (
    <MainLayout>
      <PageHeader title="Projects" subtitle="Upload a codebase and browse it here." />

      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required placeholder="New project name" aria-label="New project name" className="field min-w-0 flex-1 basis-60" />
        <button type="submit" disabled={creating || full} className="btn btn-primary">
          <Plus size={16} />
          {creating ? "Creating..." : "Create project"}
        </button>
      </form>
      {full && <p className="mt-2 text-sm text-slate-400">You have the maximum of {limit} projects.</p>}

      <GitHubPanel full={full} />

      {!projects ? (
        <div className="mt-6 h-40 animate-pulse rounded-2xl bg-white/[0.06]" />
      ) : projects.length === 0 ? (
        <div className="panel mt-6 p-12 text-center">
          <FolderGit2 size={36} className="mx-auto text-slate-600" />
          <h2 className="mt-4 text-lg font-semibold text-white">No projects yet</h2>
          <p className="mt-1 text-sm text-slate-400">Name one above, then upload a ZIP of your code.</p>
        </div>
      ) : (
        <ul className="panel mt-6 divide-y divide-white/10">
          {projects.map((project) => (
            <li key={project.id} className="flex items-center gap-3 p-4">
              <Link to={`/projects/${project.id}`} className="min-w-0 flex-1">
                <p className="truncate font-semibold text-white">{project.name}</p>
                <p className="mt-0.5 text-sm text-slate-400">
                  {statusLabel[project.indexStatus]}
                  {project.fileCount > 0 && ` · ${project.fileCount} files`}
                  {project.github && ` · ${project.github.fullName}`}
                </p>
              </Link>
              <button
                type="button"
                // Deleting is permanent, so it takes a second click.
                onClick={() => (pendingDelete === project.id ? remove(project.id) : setPendingDelete(project.id))}
                onBlur={() => setPendingDelete(null)}
                aria-label={`Delete ${project.name}`}
                className="btn btn-danger"
              >
                {pendingDelete === project.id ? "Sure?" : <Trash2 size={16} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </MainLayout>
  );
}

export default Projects;
