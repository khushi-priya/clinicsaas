'use strict';

const { env } = require('../config/environment');

function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: 'Route not found', errors: [], code: 'NOT_FOUND' });
}

// Never leaks stack traces, SQL or internals to clients.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err && err.isOperational) {
    return res.status(err.statusCode).json({ success: false, message: err.message, errors: err.errors || [], code: err.code });
  }
  if (err && err.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({ success: false, message: 'A record with these details already exists', errors: [], code: 'CONFLICT' });
  }
  if (err && err.name === 'SequelizeValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: (err.errors || []).map((e) => ({ field: e.path, message: e.message })),
      code: 'VALIDATION_ERROR',
    });
  }
  if (err && (err.type === 'entity.parse.failed' || err instanceof SyntaxError)) {
    return res.status(400).json({ success: false, message: 'Malformed JSON body', errors: [], code: 'BAD_REQUEST' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request body too large', errors: [], code: 'PAYLOAD_TOO_LARGE' });
  }
  if (err && err.name === 'MulterError') {
    const tooLarge = err.code === 'LIMIT_FILE_SIZE';
    return res.status(tooLarge ? 413 : 400).json({ success: false, message: tooLarge ? 'Image must be 5 MB or smaller' : 'Upload one image at a time', errors: [], code: tooLarge ? 'FILE_TOO_LARGE' : 'INVALID_UPLOAD' });
  }

  if (!env.isTest) {
    // eslint-disable-next-line no-console
    console.error('[error]', req.method, req.originalUrl, env.isProd ? err && err.message : err);
  }
  return res.status(500).json({ success: false, message: 'Something went wrong. Please try again later.', errors: [], code: 'INTERNAL_ERROR' });
}

module.exports = { errorHandler, notFoundHandler };
