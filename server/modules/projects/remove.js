import Job from "../jobs/Job.js";
import { deleteUploads } from "./ingest.js";
import Project from "./Project.js";
import ProjectFile from "./ProjectFile.js";

// The project goes first, so a running job can see that it is gone.
export const removeProject = async (projectId) => {
  await Project.deleteOne({ _id: projectId });
  await Promise.all([
    ProjectFile.deleteMany({ project: projectId }),
    Job.deleteMany({ project: projectId }),
    deleteUploads(projectId),
  ]);
};

export const removeUserProjects = async (userId) => {
  for (const project of await Project.find({ user: userId }).select("_id").lean()) {
    await removeProject(project._id);
  }
};
