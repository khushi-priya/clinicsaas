'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { env } = require('./config/environment');
const corsOptions = require('./config/cors');
const { sessionMiddleware } = require('./config/session');
const { apiLimiter } = require('./middleware/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const mediaController = require('./controllers/mediaController');
const mediaStorage = require('./services/localMediaStorage');

function createApp() {
  const app = express();

  if (env.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '100kb' }));
  app.use(apiLimiter);
  app.use(sessionMiddleware());

  // Verify every path against the tenant-scoped media record before static file serving.
  // Unpublished assets require an active clinic membership with website.manage.
  app.use('/uploads/clinics', mediaController.authorizeFileRead, express.static(mediaStorage.root, {
    dotfiles: 'deny', index: false, fallthrough: true, maxAge: '1h',
    setHeaders(res) { res.setHeader('X-Content-Type-Options', 'nosniff'); },
  }));

  app.use('/api/v1', require('./routes'));

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
