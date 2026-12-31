import api from "../api/api";

export const getGithubStatus = () => api.get("/api/github/status");
export const getConnectUrls = () => api.get("/api/github/connect-url");
export const connectGithub = (data) => api.post("/api/github/connect", data);
export const disconnectGithub = () => api.delete("/api/github/connection");
export const listRepositories = (installationId, page) => api.get("/api/github/repositories", { params: { installationId, page } });
export const importRepository = (data) => api.post("/api/github/import", data);
export const syncProject = (id) => api.post(`/api/github/projects/${id}/sync`);
