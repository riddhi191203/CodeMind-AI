// The background job that turns an uploaded ZIP into project files.
import crypto from "crypto";
import mongoose from "mongoose";

import { indexProject } from "../index/indexer.js";
import { registerJob } from "../jobs/queue.js";
import CodeChunk from "../index/CodeChunk.js";
import Project from "./Project.js";
import ProjectFile from "./ProjectFile.js";
import { ArchiveError, readArchive } from "./zip.js";

export const INGEST = "ingest-zip";

// The ZIP is larger than a document may be, so it waits in GridFS.
const uploads = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "uploads" });

export const storeUpload = (buffer, projectId) =>
  new Promise((resolve, reject) => {
    const stream = uploads().openUploadStream(String(projectId), { metadata: { project: projectId } });
    stream.on("error", reject);
    stream.on("finish", () => resolve(stream.id));
    stream.end(buffer);
  });

const readUpload = async (id) => {
  const chunks = [];
  for await (const chunk of uploads().openDownloadStream(id)) chunks.push(chunk);
  return Buffer.concat(chunks);
};

export const deleteUploads = async (projectId) => {
  for (const file of await uploads().find({ "metadata.project": projectId }).toArray()) {
    await uploads().delete(file._id);
  }
};

const hashOf = (content) => crypto.createHash("sha256").update(content).digest("hex");

// Writes only what differs from the last upload.
const saveFiles = async (project, files) => {
  const stored = await ProjectFile.find({ project }).select("path hash").lean();
  const previous = new Map(stored.map((file) => [file.path, file.hash]));
  const changes = { added: 0, changed: 0, unchanged: 0, removed: 0 };
  const writes = [];

  for (const file of files) {
    const hash = hashOf(file.content);
    const before = previous.get(file.path);
    previous.delete(file.path);

    if (before === hash) {
      changes.unchanged += 1;
      continue;
    }
    changes[before ? "changed" : "added"] += 1;
    writes.push({
      // Version 0 marks it for indexing.
      updateOne: { filter: { project, path: file.path }, update: { $set: { ...file, hash, indexVersion: 0 } }, upsert: true },
    });
  }

  // Whatever is left was not in this upload.
  const gone = [...previous.keys()];
  changes.removed = gone.length;

  for (let start = 0; start < writes.length; start += 200) {
    await ProjectFile.bulkWrite(writes.slice(start, start + 200), { ordered: false });
  }
  if (gone.length) await ProjectFile.deleteMany({ project, path: { $in: gone } });

  return changes;
};

// Brings a project's files and index in line with a ZIP of its source.
export const importArchive = async (project, buffer, heartbeat) => {
  const update = (values) => Project.updateOne({ _id: project }, values);

  try {
    const { files, bytes, skipped } = await readArchive(buffer, async (done, total) => {
      await heartbeat();
      await update({ progress: Math.round((done / total) * 40) });
    });

    await update({ progress: 45 });
    const changes = await saveFiles(project, files);

    await update({ progress: 55 });
    await indexProject(project, async (done, total) => {
      await heartbeat();
      await update({ progress: 55 + Math.round((done / total) * 40) });
    });

    await update({
      indexStatus: "ready",
      progress: 100,
      fileCount: files.length,
      totalBytes: bytes,
      lastImport: { ...changes, skipped },
      indexedAt: new Date(),
    });
  } catch (error) {
    // Retrying cannot fix a bad archive.
    if (error instanceof ArchiveError) error.permanent = true;
    throw error;
  }

  // The project may have been deleted while this ran.
  if (!(await Project.exists({ _id: project }))) {
    await Promise.all([ProjectFile.deleteMany({ project }), CodeChunk.deleteMany({ project })]);
  }
};

const run = async (job, heartbeat) => {
  const project = job.project;
  if (!(await Project.exists({ _id: project }))) return deleteUploads(project);
  await Project.updateOne({ _id: project }, { indexStatus: "processing", progress: 0, $unset: { error: 1 } });

  await importArchive(project, await readUpload(job.payload.upload), heartbeat);
  await deleteUploads(project);
};

// Files from an earlier successful upload are left as they were.
const fail = async (job, error) => {
  await Project.updateOne(
    { _id: job.project },
    {
      indexStatus: "failed",
      error: error instanceof ArchiveError ? error.message : "The upload could not be processed. Please try again.",
    }
  );
  await deleteUploads(job.project);
};

registerJob(INGEST, { run, fail });
