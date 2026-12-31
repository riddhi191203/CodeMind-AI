// Reads an uploaded ZIP entirely in memory. Nothing is ever written to disk
// under a name taken from the archive.
import yauzl from "yauzl";

import { decodeText, languageOf, redactSecrets, skipReason } from "./filters.js";
import { LIMITS } from "./limits.js";

// A problem with the upload itself: the message is shown to the user.
export class ArchiveError extends Error {}

const SYMLINK = 0o120000;

const openZip = (buffer) =>
  new Promise((resolve, reject) => {
    yauzl.fromBuffer(buffer, { lazyEntries: true }, (error, zip) =>
      error ? reject(new ArchiveError("That file is not a readable ZIP archive")) : resolve(zip)
    );
  });

const listEntries = (zip) =>
  new Promise((resolve, reject) => {
    const entries = [];
    if (zip.entryCount > LIMITS.zipEntries) {
      return reject(new ArchiveError("The ZIP has too many files. Leave out node_modules and build folders."));
    }
    zip.on("entry", (entry) => {
      entries.push(entry);
      zip.readEntry();
    });
    zip.on("end", () => resolve(entries));
    // yauzl refuses absolute paths and "..".
    zip.on("error", () => reject(new ArchiveError("The ZIP is damaged or holds unsafe file paths")));
    zip.readEntry();
  });

// yauzl stops with an error if an entry is larger than its declared size, so
// the size checks made before reading can be trusted.
const readEntry = (zip, entry) =>
  new Promise((resolve, reject) => {
    const fail = () => reject(new ArchiveError("The ZIP is damaged or password protected"));
    zip.openReadStream(entry, (error, stream) => {
      if (error) return fail();
      const chunks = [];
      stream.on("data", (chunk) => chunks.push(chunk));
      stream.on("error", fail);
      stream.on("end", () => resolve(Buffer.concat(chunks)));
    });
  });

// GitHub downloads wrap everything in one "repo-main/" folder; drop it.
const commonRoot = (names) => {
  const root = names[0]?.split("/")[0];
  return root && names.every((name) => name.startsWith(`${root}/`)) ? `${root}/` : "";
};

export const readArchive = async (buffer, onProgress = () => {}) => {
  const zip = await openZip(buffer);
  const entries = (await listEntries(zip)).filter(
    (entry) => !entry.fileName.endsWith("/") && !entry.fileName.startsWith("__MACOSX/")
  );
  const root = commonRoot(entries.map((entry) => entry.fileName));

  const files = new Map();
  const skipped = { count: 0, reasons: {}, samples: [] };
  const skip = (path, reason) => {
    skipped.count += 1;
    skipped.reasons[reason] = (skipped.reasons[reason] || 0) + 1;
    if (skipped.samples.length < LIMITS.skippedSamples) skipped.samples.push({ path, reason });
  };

  let bytes = 0;
  for (const [index, entry] of entries.entries()) {
    const path = entry.fileName.slice(root.length);
    const reason =
      ((entry.externalFileAttributes >>> 16) & 0o170000) === SYMLINK
        ? "symbolic link"
        : path.length > 400 || /[\x00-\x1f]/.test(path)
          ? "unusable name"
          : skipReason(path) || (entry.uncompressedSize > LIMITS.fileBytes ? "over 200 KB" : null);

    if (reason) {
      skip(path, reason);
    } else if (!files.has(path)) {
      const text = decodeText(await readEntry(zip, entry));

      if (text === null) {
        skip(path, "binary");
      } else {
        const content = redactSecrets(text);
        const size = Buffer.byteLength(content);
        bytes += size;

        // Refuse rather than keep an arbitrary part of the project.
        if (files.size >= LIMITS.files || bytes > LIMITS.projectBytes) {
          throw new ArchiveError(
            `The project is too large (limit: ${LIMITS.files} source files and ${LIMITS.projectBytes / 1024 / 1024} MB). Upload a smaller folder.`
          );
        }
        files.set(path, { path, content, size, language: languageOf(path) });
      }
    }

    if (index % 50 === 0) await onProgress(index + 1, entries.length);
  }

  if (!files.size) throw new ArchiveError("No source files were found in the ZIP");

  return { files: [...files.values()], bytes, skipped };
};
