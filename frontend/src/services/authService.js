import api, { setCsrfToken, refreshCsrf } from './api';

const unwrap = (p) => p.then((r) => r.data);

export const authService = {
  me: () => unwrap(api.get('/auth/me')),
  login: ({ identifier, password, portal }) => unwrap(api.post('/auth/login', { identifier, password, portal })),
  mfaVerify: (code) => unwrap(api.post('/auth/mfa/verify', { code })),
  mfaSetup: () => unwrap(api.post('/auth/mfa/setup')),
  mfaEnable: (code) => unwrap(api.post('/auth/mfa/enable', { code })),
  mfaDisable: (password, code) => unwrap(api.post('/auth/mfa/disable', { password, code })),
  logout: async () => {
    try { await api.post('/auth/logout'); } finally { setCsrfToken(null); }
  },
  clinics: () => unwrap(api.get('/auth/clinics')),
  selectClinic: (clinicId) => unwrap(api.post('/auth/select-clinic', { clinicId })),
  permissions: () => unwrap(api.get('/auth/permissions')),
  changePassword: (body) => unwrap(api.post('/auth/change-password', body)),
  forgotPassword: (identifier) => unwrap(api.post('/auth/forgot-password', { identifier })),
  verifyResetOtp: (identifier, otp) => unwrap(api.post('/auth/verify-reset-otp', { identifier, otp })),
  resetPassword: (body) => unwrap(api.post('/auth/reset-password', body)),
  sendOtp: (identifier, purpose) => unwrap(api.post('/auth/send-otp', { identifier, purpose })),
  verifyOtp: (identifier, purpose, otp) => unwrap(api.post('/auth/verify-otp', { identifier, purpose, otp })),
  verifyEmail: (otp) => unwrap(api.post('/auth/verify-email', { otp })),
  verifyMobile: (otp) => unwrap(api.post('/auth/verify-mobile', { otp })),
  bootstrapCsrf: refreshCsrf,
};
