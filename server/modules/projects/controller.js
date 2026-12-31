import Job from "../jobs/Job.js";
import { kickWorker } from "../jobs/queue.js";
import { reject } from "../../middleware/validate.js";
import { INGEST, storeUpload } from "./ingest.js";
import { LIMITS } from "./limits.js";
import Project from "./Project.js";
import ProjectFile from "./ProjectFile.js";
import { removeProject } from "./remove.js";

export const publicProject = (project) => ({
  id: project._id,
  name: project.name,
  description: project.description,
  source: project.source,
  github: project.github && {
    fullName: project.github.fullName,
    branch: project.github.branch,
    lastSha: project.github.lastSha,
  },
  indexStatus: project.indexStatus,
  progress: project.progress,
  error: project.indexStatus === "failed" ? project.error : undefined,
  fileCount: project.fileCount,
  totalBytes: project.totalBytes,
  lastImport: project.lastImport,
  indexedAt: project.indexedAt,
  createdAt: project.createdAt,
  updatedAt: project.updatedAt,
});

export const listProjects = async (req, res) => {
  const projects = await Project.find({ user: req.user.id }).sort({ updatedAt: -1 }).lean();
  res.json({ success: true, projects: projects.map(publicProject), limit: LIMITS.projectsPerUser });
};

export const createProject = async (req, res) => {
  if ((await Project.countDocuments({ user: req.user.id })) >= LIMITS.projectsPerUser) {
    return reject(res, `You can have ${LIMITS.projectsPerUser} projects. Delete one to add another.`);
  }

  const { name, description } = req.body;
  const project = await Project.create({ user: req.user.id, name: name.trim(), description });
  res.status(201).json({ success: true, project: publicProject(project) });
};

export const getProject = (req, res) => res.json({ success: true, project: publicProject(req.project) });

export const updateProject = async (req, res) => {
  const { name, description } = req.body;
  if (name !== undefined) req.project.name = name.trim();
  if (description !== undefined) req.project.description = description;
  await req.project.save();
  res.json({ success: true, project: publicProject(req.project) });
};

export const deleteProject = async (req, res) => {
  await removeProject(req.project._id);
  res.json({ success: true });
};

// Stops uploads before projects fill the database.
export const storageFull = async () => {
  const [row] = await Project.aggregate([{ $group: { _id: null, bytes: { $sum: "$totalBytes" } } }]);
  const cap = Number(process.env.MAX_TOTAL_PROJECT_MB || LIMITS.totalStoredMb) * 1024 * 1024;
  return (row?.bytes || 0) >= cap;
};

export const uploadArchive = async (req, res) => {
  if (!req.file) return reject(res, "Choose a ZIP file to upload");
  if (req.project.source === "github") return reject(res, "This project follows a GitHub repository. Use Sync instead.");
  if (await storageFull()) {
    return res.status(507).json({ success: false, message: "Project storage is full. Uploads are paused for now." });
  }

  // Claims the project in one step, so two uploads can't run at once.
  const previous = await Project.findOneAndUpdate(
    { _id: req.project._id, indexStatus: { $nin: ["queued", "processing"] } },
    { indexStatus: "queued", progress: 0, $unset: { error: 1 } }
  );
  if (!previous) {
    return res.status(409).json({ success: false, message: "This project is still processing an upload" });
  }

  try {
    const upload = await storeUpload(req.file.buffer, previous._id);
    await Job.create({ type: INGEST, project: previous._id, payload: { upload } });
  } catch (error) {
    await Project.updateOne({ _id: previous._id }, { indexStatus: previous.indexStatus });
    throw error;
  }

  kickWorker();
  res.status(202).json({ success: true, message: "Upload received" });
};

export const getTree = async (req, res) => {
  const files = await ProjectFile.find({ project: req.project._id })
    .select("-_id path language size")
    .sort({ path: 1 })
    .lean();

  res.json({ success: true, files });
};

export const getFile = async (req, res) => {
  const path = req.query.path;
  if (typeof path !== "string" || !path) return reject(res, "A file path is required");

  const file = await ProjectFile.findOne({ project: req.project._id, path })
    .select("-_id path language size content symbols imports")
    .lean();

  if (!file) return res.status(404).json({ success: false, message: "File not found" });

  const users = await ProjectFile.find({ project: req.project._id, imports: path }).select("-_id path").sort({ path: 1 }).lean();
  res.json({ success: true, file: { ...file, importedBy: users.map((user) => user.path) } });
};
