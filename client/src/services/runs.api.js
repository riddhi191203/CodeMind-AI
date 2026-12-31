import api from "../api/api";

export const listRuns = (id) => api.get(`/api/projects/${id}/runs`);
export const getRunSetup = (id) => api.get(`/api/projects/${id}/runs/setup`);
export const startRun = (id, data) => api.post(`/api/projects/${id}/runs`, data);
export const getRun = (id, runId) => api.get(`/api/projects/${id}/runs/${runId}`);
export const writeBugTest = (id, sessionId, attempt) => api.post(`/api/projects/${id}/debug/${sessionId}/test`, { attempt });
export const fixTest = (id, path) => api.post(`/api/projects/${id}/tests/fix`, { path });
