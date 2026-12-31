// Sized for the free tiers this app runs on (512 MB of memory and of database).
export const LIMITS = {
  projectsPerUser: 5,
  zipBytes: 25 * 1024 * 1024,
  zipEntries: 20000,
  files: 2000,
  fileBytes: 200 * 1024,
  projectBytes: 10 * 1024 * 1024,
  skippedSamples: 50,
  // Source text of all projects together. With the search index it takes about
  // four times this in the database. MAX_TOTAL_PROJECT_MB overrides it.
  totalStoredMb: 75,
};
