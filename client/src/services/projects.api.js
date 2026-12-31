import api from "../api/api";

export const listProjects = () => api.get("/api/projects");
export const createProject = (data) => api.post("/api/projects", data);
export const getProject = (id) => api.get(`/api/projects/${id}`);
export const deleteProject = (id) => api.delete(`/api/projects/${id}`);
export const getTree = (id) => api.get(`/api/projects/${id}/tree`);
export const getFile = (id, path) => api.get(`/api/projects/${id}/file`, { params: { path } });

export const uploadArchive = (id, file, onPercent) => {
  const data = new FormData();
  data.append("archive", file);

  return api.post(`/api/projects/${id}/upload`, data, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (event) => event.total && onPercent(Math.round((event.loaded / event.total) * 100)),
  });
};
