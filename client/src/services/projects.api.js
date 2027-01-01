import api, { endSession } from "../api/api";

export const listProjects = () => api.get("/api/projects");
export const createProject = (data) => api.post("/api/projects", data);
export const getProject = (id) => api.get(`/api/projects/${id}`);
export const renameProject = (id, name) => api.patch(`/api/projects/${id}`, { name });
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

export const getArchitecture = (id, depth) => api.get(`/api/projects/${id}/architecture`, { params: depth ? { depth } : {} });
export const searchProject = (id, q) => api.get(`/api/projects/${id}/search`, { params: { q } });
export const listConversations = (id) => api.get(`/api/projects/${id}/conversations`);
export const getConversation = (id, conversationId) => api.get(`/api/projects/${id}/conversations/${conversationId}`);
export const deleteConversation = (id, conversationId) => api.delete(`/api/projects/${id}/conversations/${conversationId}`);

// The answer arrives as one JSON event per line, so this uses fetch.
export const askProject = async (id, body, { signal, onEvent }) => {
  const response = await fetch(`${import.meta.env.VITE_API_URL}/api/projects/${id}/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("codemind-token")}`,
    },
    body: JSON.stringify(body),
    signal,
  });

  if (response.status === 401) return endSession();
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "The question could not be sent");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop();
    lines.filter(Boolean).forEach((line) => onEvent(JSON.parse(line)));
  }
};
export const listDebugSessions = (id) => api.get(`/api/projects/${id}/debug`);
export const getDebugSession = (id, sessionId) => api.get(`/api/projects/${id}/debug/${sessionId}`);
export const deleteDebugSession = (id, sessionId) => api.delete(`/api/projects/${id}/debug/${sessionId}`);
export const debugProject = (id, data) => api.post(`/api/projects/${id}/debug`, data);
export const listDocuments = (id) => api.get(`/api/projects/${id}/docs`);
export const getDocument = (id, kind) => api.get(`/api/projects/${id}/docs/${kind}`);
export const generateDocument = (id, kind) => api.post(`/api/projects/${id}/docs/${kind}`);
export const saveDocument = (id, kind, content) => api.put(`/api/projects/${id}/docs/${kind}`, { content });
export const listTestTargets = (id) => api.get(`/api/projects/${id}/tests`);
export const getTestTarget = (id, path) => api.get(`/api/projects/${id}/tests/file`, { params: { path } });
export const writeTests = (id, data) => api.post(`/api/projects/${id}/tests`, data);
