import api from "../api/api";

export const listSnippets = () => api.get("/api/snippets");
export const getSnippet = (id) => api.get(`/api/snippets/${id}`);
export const createSnippet = (snippet) => api.post("/api/snippets", snippet);
export const updateSnippet = (id, snippet) => api.put(`/api/snippets/${id}`, snippet);
export const deleteSnippet = (id) => api.delete(`/api/snippets/${id}`);
export const getActivity = () => api.get("/api/activity");
