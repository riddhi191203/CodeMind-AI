import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FolderGit2, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

import GitHubPanel from "../components/projects/GitHubPanel";
import PageHeader from "../components/ui/PageHeader";
import ConfirmButton from "../components/ui/ConfirmButton";
import EmptyState from "../components/ui/EmptyState";
import Skeleton from "../components/ui/Skeleton";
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
        <Skeleton className="mt-6 h-40" />
      ) : projects.length === 0 ? (
        <EmptyState icon={FolderGit2} title="No projects yet" className="mt-6">Name one above, then upload a ZIP of your code.</EmptyState>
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
              <ConfirmButton onConfirm={() => remove(project.id)} label={`Delete ${project.name}`}>
                <Trash2 size={16} />
              </ConfirmButton>
            </li>
          ))}
        </ul>
      )}
    </MainLayout>
  );
}

export default Projects;
