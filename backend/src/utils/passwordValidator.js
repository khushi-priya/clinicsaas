'use strict';

const MIN_LENGTH = 8;
const MAX_LENGTH = 72; // bcrypt only uses the first 72 bytes

/** Returns an array of human readable problems (empty array when the password is acceptable). */
function passwordProblems(password) {
  const problems = [];
  if (typeof password !== 'string') return ['Password is required'];
  if (password.length < MIN_LENGTH) problems.push(`Password must be at least ${MIN_LENGTH} characters`);
  if (Buffer.byteLength(password, 'utf8') > MAX_LENGTH) problems.push(`Password must be at most ${MAX_LENGTH} bytes`);
  if (!/[a-z]/.test(password)) problems.push('Password must contain a lowercase letter');
  if (!/[A-Z]/.test(password)) problems.push('Password must contain an uppercase letter');
  if (!/\d/.test(password)) problems.push('Password must contain a number');
  if (!/[^A-Za-z0-9]/.test(password)) problems.push('Password must contain a special character');
  return problems;
}

module.exports = { passwordProblems, MIN_LENGTH, MAX_LENGTH };
