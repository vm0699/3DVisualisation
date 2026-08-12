async function req(url, options = {}) {
  const res = await fetch(url, options);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

export const api = {
  listEngines: () => req('/api/engines'),
  listProjects: () => req('/api/projects'),
  createProject: (name) =>
    req('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
  getProject: (id) => req(`/api/projects/${id}`),
  deleteProject: (id) => req(`/api/projects/${id}`, { method: 'DELETE' }),
  uploadPhoto: (projectId, file, side) => {
    const form = new FormData();
    form.append('side', side);
    form.append('photo', file);
    return req(`/api/projects/${projectId}/photos`, { method: 'POST', body: form });
  },
  deletePhoto: (projectId, photoId) =>
    req(`/api/projects/${projectId}/photos/${photoId}`, { method: 'DELETE' }),
  generate: (projectId, engine) =>
    req(`/api/projects/${projectId}/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ engine }),
    }),
};
