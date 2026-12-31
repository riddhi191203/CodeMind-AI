import ProjectFile from "../projects/ProjectFile.js";
import logger from "../../utils/logger.js";
import { chunkFile } from "./chunk.js";
import CodeChunk from "./CodeChunk.js";
import { analyzeSource } from "./parse.js";
import { resolveImports } from "./resolve.js";
import { termsOf } from "./terms.js";

// Raise this to have every file indexed again on the next upload.
export const INDEX_VERSION = 1;

// Lets web requests be served between files.
const breathe = () => new Promise((resolve) => setImmediate(resolve));

const indexFile = async (project, file) => {
  let analysis = { symbols: [], specifiers: [] };
  try {
    analysis = await analyzeSource(file.path, file.language, file.content);
  } catch (error) {
    // It can still be searched as plain text.
    logger.warn({ reason: error.message, path: file.path }, "Could not parse a file");
  }

  const chunks = chunkFile(file.content, analysis.symbols).map((chunk) => ({
    ...chunk,
    project,
    path: file.path,
    terms: termsOf(`${file.path} ${chunk.symbol} ${chunk.text}`),
  }));

  await CodeChunk.deleteMany({ project, path: file.path });
  if (chunks.length) await CodeChunk.insertMany(chunks, { lean: true });
  await ProjectFile.updateOne(
    { _id: file._id },
    { symbols: analysis.symbols, specifiers: analysis.specifiers, indexVersion: INDEX_VERSION }
  );
};

// Indexes the files that are new or changed, then relinks imports.
export const indexProject = async (project, onProgress = () => {}) => {
  const pending = await ProjectFile.find({ project, indexVersion: { $ne: INDEX_VERSION } }).select("_id").lean();

  for (const [done, { _id }] of pending.entries()) {
    const file = await ProjectFile.findById(_id).select("path language content").lean();
    if (file) await indexFile(project, file);
    if (done % 25 === 0) await onProgress(done, pending.length);
    await breathe();
  }

  const files = await ProjectFile.find({ project }).select("path language specifiers").lean();
  const paths = new Set(files.map((file) => file.path));

  // Chunks of files that are no longer there.
  await CodeChunk.deleteMany({ project, path: { $nin: [...paths] } });

  // Adding or removing a file can change what other files' imports point to.
  if (files.length) {
    await ProjectFile.bulkWrite(
      files.map((file) => ({
        updateOne: {
          filter: { _id: file._id },
          update: { $set: { imports: resolveImports(file.path, file.language, file.specifiers || [], paths) } },
          timestamps: false,
        },
      })),
      { ordered: false }
    );
  }
};
