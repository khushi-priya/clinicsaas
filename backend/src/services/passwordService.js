'use strict';

const bcrypt = require('bcrypt');
const { env } = require('../config/environment');
const { passwordProblems } = require('../utils/passwordValidator');
const { badRequest } = require('../utils/errors');

// Used to keep response time similar when the account does not exist.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 4);

const hashPassword = (plain) => bcrypt.hash(plain, env.bcryptRounds);
const comparePassword = (plain, hash) => bcrypt.compare(String(plain), hash || DUMMY_HASH).then((ok) => Boolean(hash) && ok);

function assertStrongPassword(password, confirmPassword) {
  const problems = passwordProblems(password);
  if (problems.length) {
    throw badRequest('Password does not meet the requirements', {
      code: 'WEAK_PASSWORD',
      errors: problems.map((message) => ({ field: 'password', message })),
    });
  }
  if (confirmPassword !== undefined && password !== confirmPassword) {
    throw badRequest('Passwords do not match', {
      code: 'PASSWORD_MISMATCH',
      errors: [{ field: 'confirmPassword', message: 'Passwords do not match' }],
    });
  }
}

module.exports = { hashPassword, comparePassword, assertStrongPassword };
