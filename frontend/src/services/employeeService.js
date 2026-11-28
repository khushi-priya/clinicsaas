import api from './api';

const unwrap = (p) => p.then((r) => r.data);

export const employeeService = {
  list: (params) => unwrap(api.get('/clinic/employees', { params })),
  get: (id) => unwrap(api.get(`/clinic/employees/${id}`)),
  create: (body) => unwrap(api.post('/clinic/employees', body)),
  update: (id, body) => unwrap(api.patch(`/clinic/employees/${id}`, body)),
  setStatus: (id, status) => unwrap(api.patch(`/clinic/employees/${id}/status`, { status })),
  resendInvitation: (id) => unwrap(api.post(`/clinic/employees/${id}/resend-invitation`)),
  revokeInvitation: (id) => unwrap(api.post(`/clinic/employees/${id}/revoke-invitation`)),
};
