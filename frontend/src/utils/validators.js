export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((v || '').trim());
export const sanitizeMobileInput = (v) => {
  let digits = String(v ?? '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  return digits.slice(0, 10);
};
export const mobileDigits = (v) => sanitizeMobileInput(v);
export const isMobile = (v) => {
  const digits = String(v ?? '').replace(/\D/g, '');
  const national = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(national);
};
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
