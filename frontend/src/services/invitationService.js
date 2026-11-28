import api from './api';

const unwrap = (p) => p.then((r) => r.data);

export const invitationService = {
  verify: (token) => unwrap(api.get(`/invitations/verify/${encodeURIComponent(token)}`)),
  accept: (body) => unwrap(api.post('/invitations/accept', body)),
};
