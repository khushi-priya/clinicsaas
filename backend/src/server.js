'use strict';

const { env, validateEnvironment } = require('./config/environment');
const { sequelize } = require('./models');
const { createApp } = require('./app');
const { closeStore } = require('./config/session');

async function start() {
  validateEnvironment();
  await sequelize.authenticate();

  // Fail fast if migrations have not been run (we never use sync/alter).
  const [tables] = await sequelize.query("SHOW TABLES LIKE 'users'");
  if (!tables.length) throw new Error('Database schema missing. Run: npm run migrate && npm run seed');

  const app = createApp();
  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`API listening on http://localhost:${env.port} (${env.nodeEnv})`);
    console.log('[config] Clinic image storage is local at backend/uploads/clinics. Cloudinary credentials are not required.');
    if (!env.smtp.host) {
      // eslint-disable-next-line no-console
      console.log('[dev] SMTP not configured: OTPs / invitation links are printed to this console instead of being emailed.');
    }
  });

  const shutdown = async () => {
    server.close(async () => {
      await closeStore();
      await sequelize.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
