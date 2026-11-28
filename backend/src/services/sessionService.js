'use strict';

const { env } = require('../config/environment');
const { generateToken } = require('../utils/tokenGenerator');

const regenerate = (req) =>
  new Promise((resolve, reject) => req.session.regenerate((err) => (err ? reject(err) : resolve())));
const save = (req) => new Promise((resolve, reject) => req.session.save((err) => (err ? reject(err) : resolve())));
const destroy = (req) =>
  new Promise((resolve, reject) => {
    if (!req.session) return resolve();
    return req.session.destroy((err) => (err ? reject(err) : resolve()));
  });

/**
 * Starts an authenticated session. The old session id is discarded (session rotation) so a
 * pre-login session id can never become an authenticated one (session fixation).
 * Returns the fresh CSRF token for the new session.
 */
async function startSession(req, { user, portal, activeClinicId = null, activeMembershipId = null }) {
  await regenerate(req);
  req.session.userId = user.id;
  req.session.sessionVersion = user.sessionVersion;
  req.session.portal = portal;
  req.session.activeClinicId = activeClinicId;
  req.session.activeMembershipId = activeMembershipId;
  req.session.csrfToken = generateToken(24);
  req.session.authAt = Date.now();
  await save(req);
  return req.session.csrfToken;
}

async function endSession(req, res) {
  await destroy(req);
  res.clearCookie(env.session.cookieName, {
    httpOnly: true,
    secure: env.session.secureCookie,
    sameSite: env.session.sameSite,
  });
}

function ensureCsrfToken(req) {
  if (!req.session.csrfToken) req.session.csrfToken = generateToken(24);
  return req.session.csrfToken;
}

module.exports = { startSession, endSession, ensureCsrfToken, regenerate, save, destroy };
