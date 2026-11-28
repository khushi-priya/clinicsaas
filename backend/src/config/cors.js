'use strict';

const { env } = require('./environment');

// Explicit allow-list of trusted origins. Credentials (cookies) are enabled, so "*" is never used.
const corsOptions = {
  origin(origin, callback) {
    // Same-origin / server-to-server / curl requests have no Origin header.
    if (!origin) return callback(null, true);
    if (env.corsOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Accept'],
  maxAge: 600,
};

module.exports = corsOptions;
