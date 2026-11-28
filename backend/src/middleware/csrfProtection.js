'use strict';

const crypto = require('crypto');
const { ensureCsrfToken } = require('../services/sessionService');
const { AppError } = require('../utils/errors');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Session-bound CSRF protection (synchroniser token pattern) for cookie-authenticated requests.
 * The token lives in the server-side session; the SPA obtains it from POST /auth/refresh-csrf (or from
 * login / select-clinic responses) and echoes it in the X-CSRF-Token header on every state-changing call.
 * A forged cross-site request cannot read the token, so it cannot supply the header.
 */
function csrfProtection(req, res, next) {
  const expected = ensureCsrfToken(req);
  if (SAFE_METHODS.has(req.method)) return next();
  // The only unauthenticated bootstrap endpoint; it returns the token but changes no state.
  if (req.path === '/auth/refresh-csrf') return next();

  const supplied = req.get('x-csrf-token') || '';
  const a = Buffer.from(String(supplied));
  const b = Buffer.from(String(expected));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new AppError(403, 'Invalid or missing CSRF token', { code: 'CSRF_INVALID' }));
  }
  return next();
}

module.exports = csrfProtection;
