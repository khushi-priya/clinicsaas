'use strict';

const { badRequest } = require('../utils/errors');

/** Validates req[source] with a zod schema and replaces it with the parsed (typed, trimmed) value. */
const validateRequest = (schema, source = 'body') => {
  if (!schema || typeof schema.safeParse !== 'function') {
    const received = schema === undefined ? 'undefined' : schema === null ? 'null' : typeof schema;
    throw new TypeError(`Invalid validation schema for request ${source}: expected a schema with safeParse(), received ${received}. Check the validator import and exported schema name.`);
  }
  return (req, res, next) => {
    const result = schema.safeParse(req[source] === undefined ? {} : req[source]);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(badRequest(errors[0] ? errors[0].message : 'Validation failed', { code: 'VALIDATION_ERROR', errors }));
    }
    req[source] = result.data;
    return next();
  };
};

module.exports = validateRequest;
