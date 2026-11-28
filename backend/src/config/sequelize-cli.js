'use strict';

// Used only by sequelize-cli. Test migrations load .env.test and are pinned to the isolated test DB.
const path = require('path');
const dotenv = require('dotenv');
dotenv.config();
const cliEnv = process.env.NODE_ENV || 'development';
if (cliEnv === 'test') {
  dotenv.config({ path: path.resolve(__dirname, '../../.env.test'), override: true });
  process.env.DB_NAME = 'clinic_saas_test';
  process.env.DB_PORT = '3307';
}

const base = () => ({
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD || null,
  database: process.env.DB_NAME,
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '3306', 10),
  dialect: 'mysql',
  timezone: '+00:00',
  logging: false,
});

module.exports = {
  development: base(),
  test: { ...base(), database: 'clinic_saas_test', port: 3307 },
  production: base(),
};
