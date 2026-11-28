import api from './api';

const unwrap = (p) => p.then((r) => r.data);

export const roleService = {
  list: () => unwrap(api.get('/clinic/roles')),
  catalog: () => unwrap(api.get('/clinic/roles/permission-catalog')),
  get: (id) => unwrap(api.get(`/clinic/roles/${id}`)),
  create: (body) => unwrap(api.post('/clinic/roles', body)),
  update: (id, body) => unwrap(api.patch(`/clinic/roles/${id}`, body)),
  setPermissions: (id, permissions) => unwrap(api.put(`/clinic/roles/${id}/permissions`, { permissions })),
  duplicate: (id, name) => unwrap(api.post(`/clinic/roles/${id}/duplicate`, name ? { name } : {})),
  setStatus: (id, isActive) => unwrap(api.patch(`/clinic/roles/${id}/status`, { isActive })),
  remove: (id) => unwrap(api.delete(`/clinic/roles/${id}`)),
};
