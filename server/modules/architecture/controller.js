import ProjectFile from "../projects/ProjectFile.js";
import { analyzeArchitecture } from "./graph.js";

export const getArchitecture = async (req, res) => {
  const files = await ProjectFile.find({ project: req.project._id }).select("-_id path language imports").lean();
  const depth = Number(req.query.depth);

  res.json({ success: true, architecture: analyzeArchitecture(files, { depth }) });
};
