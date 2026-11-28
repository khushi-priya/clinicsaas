'use strict';

function success(res, { message = 'OK', data = {}, status = 200 } = {}) {
  return res.status(status).json({ success: true, message, data });
}

function created(res, { message = 'Created', data = {} } = {}) {
  return success(res, { message, data, status: 201 });
}

function failure(res, { message = 'Request failed', status = 400, errors = [], code } = {}) {
  const body = { success: false, message, errors };
  if (code) body.code = code;
  return res.status(status).json(body);
}

// Wraps async route handlers so rejected promises reach the error handler.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { success, created, failure, asyncHandler };
