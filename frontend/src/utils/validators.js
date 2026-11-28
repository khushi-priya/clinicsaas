export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((v || '').trim());
export const sanitizeMobileInput = (v) => String(v ?? '').replace(/\D/g, '').slice(0, 10);
export const mobileDigits = (v) => sanitizeMobileInput(String(v ?? '').replace(/\D/g, '').slice(-10));
export const isMobile = (v) => /^\d{10}$/.test((v || '').trim());
export const isIdentifier = (v) => isEmail(v) || isMobile(v);

export function passwordChecks(password = '') {
  return [
    { id: 'len', label: 'At least 8 characters', ok: password.length >= 8 },
    { id: 'lower', label: 'A lowercase letter', ok: /[a-z]/.test(password) },
    { id: 'upper', label: 'An uppercase letter', ok: /[A-Z]/.test(password) },
    { id: 'num', label: 'A number', ok: /\d/.test(password) },
    { id: 'sym', label: 'A special character', ok: /[^A-Za-z0-9]/.test(password) },
  ];
}
export const isStrongPassword = (p) => passwordChecks(p).every((c) => c.ok);

export const required = (v) => (String(v ?? '').trim() ? null : 'This field is required');
