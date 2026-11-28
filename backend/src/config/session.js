'use strict';

const session = require('express-session');
const MySQLStoreFactory = require('express-mysql-session');
const { env } = require('./environment');

const MySQLStore = MySQLStoreFactory(session);

let store;

function getStore() {
  if (!store) {
    store = new MySQLStore({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.name,
      // The "sessions" table is created by a migration, not by the store.
      createDatabaseTable: false,
      schema: {
        tableName: 'sessions',
        columnNames: { session_id: 'session_id', expires: 'expires', data: 'data' },
      },
      clearExpired: true,
      checkExpirationInterval: 15 * 60 * 1000,
      expiration: env.session.maxAgeMs,
    });
  }
  return store;
}

function closeStore() {
  if (store) {
    return new Promise((resolve) => store.close(resolve));
  }
  return Promise.resolve();
}

function sessionMiddleware() {
  return session({
    name: env.session.cookieName,
    secret: env.session.secret,
    store: getStore(),
    resave: false,
    saveUninitialized: true, // pre-login flows (CSRF token, registration state) need a session
    rolling: true,
    unset: 'destroy',
    cookie: {
      httpOnly: true,
      secure: env.session.secureCookie,
      sameSite: env.session.sameSite,
      maxAge: env.session.maxAgeMs,
    },
  });
}

module.exports = { sessionMiddleware, getStore, closeStore };
