'use strict';

class AppError extends Error {
  constructor(statusCode, message, { code = 'ERROR', errors = [] } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    this.isOperational = true;
  }
}

const badRequest = (message, opts) => new AppError(400, message, { code: 'BAD_REQUEST', ...opts });
const unauthorized = (message = 'Authentication required', opts) =>
  new AppError(401, message, { code: 'UNAUTHENTICATED', ...opts });
const forbidden = (message = 'You do not have permission to perform this action', opts) =>
  new AppError(403, message, { code: 'FORBIDDEN', ...opts });
const notFound = (message = 'Resource not found', opts) =>
  new AppError(404, message, { code: 'NOT_FOUND', ...opts });
const conflict = (message, opts) => new AppError(409, message, { code: 'CONFLICT', ...opts });
const tooMany = (message, opts) => new AppError(429, message, { code: 'TOO_MANY_REQUESTS', ...opts });

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict, tooMany };
