'use strict';

const request = require('supertest');
const bcrypt = require('bcrypt');
const { QueryTypes } = require('sequelize');
const models = require('../src/models');
const { createApp } = require('../src/app');
const { outbox } = require('../src/services/emailService');
const { runCatalogSeeders } = require('../src/seeders/runSeeders');
const { seedSuperAdmin } = require('../src/seeders/superAdminSeeder');

const { sequelize, User, Clinic, Branch, Role, ClinicMembership, UserBranch, Permission, RolePermission } = models;
const app = createApp();
const PASSWORD = 'Str0ng#Passw0rd';

const REQUIRED_TEST_TABLES = [
  'users', 'clinics', 'branches', 'roles', 'permissions', 'clinic_memberships', 'role_permissions', 'user_branches',
  'invitations', 'otp_verifications', 'password_reset_tokens', 'audit_logs', 'user_platform_roles', 'patient_profiles',
  'sessions', 'clinic_approval_requests', 'clinic_working_hours', 'clinic_holidays', 'branch_working_hours', 'branch_holidays',
  'branch_manager_assignments', 'doctor_profiles', 'doctor_branch_settings', 'doctor_schedules', 'doctor_leaves', 'billing_settings',
  'clinic_services', 'clinic_service_branches', 'clinic_packages', 'clinic_package_branches', 'clinic_package_services', 'sequelizemeta',
  'media_assets', 'clinic_patients', 'clinic_appointments', 'clinic_triage_records', 'clinic_queue_entries', 'clinic_consultations', 'clinic_vitals', 'patient_medical_documents',
  'clinic_categories', 'clinic_specialities', 'clinic_prescriptions',
  'subscription_plans', 'platform_modules', 'subscription_plan_modules', 'clinic_subscriptions', 'subscription_events',
  'subscription_payments', 'subscription_invoices', 'support_tickets', 'support_ticket_replies',
];

// Child-to-parent order. Global roles and permissions are deliberately retained and re-seeded.
const TEST_DATA_DELETE_ORDER = [
  'clinic_specialities',
  'support_ticket_replies', 'support_tickets', 'subscription_invoices', 'subscription_payments', 'subscription_events',
  'clinic_subscriptions', 'subscription_plan_modules',
  'patient_medical_documents', 'clinic_prescriptions', 'clinic_vitals', 'clinic_consultations', 'clinic_triage_records', 'clinic_queue_entries', 'clinic_appointments', 'doctor_leaves', 'clinic_patients', 'media_assets', 'audit_logs', 'clinic_approval_requests', 'clinic_package_services', 'clinic_package_branches', 'clinic_service_branches',
  'clinic_services', 'clinic_packages', 'billing_settings', 'doctor_schedules', 'doctor_branch_settings', 'doctor_profiles',
  'branch_manager_assignments', 'branch_holidays', 'branch_working_hours', 'user_branches', 'clinic_holidays', 'clinic_working_hours',
  'invitations', 'otp_verifications', 'password_reset_tokens', 'patient_profiles', 'user_platform_roles', 'sessions', 'clinic_memberships',
];

async function resetDb() {
  if (process.env.NODE_ENV !== 'test') throw new Error(`Refusing test cleanup: NODE_ENV must be "test" (received "${process.env.NODE_ENV || ''}")`);
  if (sequelize.config.database !== 'clinic_saas_test') throw new Error(`Refusing test cleanup: Sequelize database must be clinic_saas_test (configured "${sequelize.config.database}")`);
  if (Number(sequelize.config.port) !== 3307) throw new Error(`Refusing test cleanup: MySQL port must be 3307 (configured "${sequelize.config.port}")`);

  try {
    await sequelize.authenticate();
    await sequelize.transaction(async (transaction) => {
      const [active] = await sequelize.query('SELECT DATABASE() AS activeDatabase', { transaction, type: QueryTypes.SELECT });
      if (active?.activeDatabase !== 'clinic_saas_test') {
        throw new Error(`Refusing test cleanup: connected database is "${active?.activeDatabase || 'unknown'}", expected "clinic_saas_test"`);
      }
      const tables = await sequelize.query(
        'SELECT TABLE_NAME AS tableName FROM information_schema.tables WHERE table_schema = DATABASE()',
        { transaction, type: QueryTypes.SELECT }
      );
      const existing = new Set(tables.map((row) => row.tableName));
      const missing = REQUIRED_TEST_TABLES.filter((table) => !existing.has(table));
      if (missing.length) {
        const error = new Error(`Test database schema is incomplete. Missing required table(s): ${missing.join(', ')}. Run "npm run migrate:test" from backend.`);
        error.code = 'TEST_DB_SCHEMA_INCOMPLETE';
        throw error;
      }

      for (const table of TEST_DATA_DELETE_ORDER) {
        // Table names come only from the fixed allowlist above; all statements use the verified transaction connection.
        // eslint-disable-next-line no-await-in-loop
        await sequelize.query(`DELETE FROM \`${table}\``, { transaction });
      }
      await sequelize.query('DELETE FROM role_permissions WHERE roleId IN (SELECT id FROM roles WHERE clinicId IS NOT NULL)', { transaction });
      await sequelize.query('DELETE FROM roles WHERE clinicId IS NOT NULL', { transaction });
      await sequelize.query('DELETE FROM branches', { transaction });
      await sequelize.query('DELETE FROM clinics', { transaction });
      await sequelize.query('DELETE FROM users', { transaction });
      await sequelize.query('DELETE FROM platform_modules', { transaction });
      await sequelize.query('DELETE FROM subscription_plans', { transaction });
    });
  } catch (error) {
    if (error.code === 'TEST_DB_SCHEMA_INCOMPLETE' || error.message.startsWith('Refusing test cleanup')) throw error;
    const original = error.original || error.parent || error;
    const reason = original.sqlMessage || original.message || error.message;
    throw new Error(`Test database cleanup failed${original.code ? ` [${original.code}]` : ''}: ${reason}`, { cause: error });
  }
  outbox.length = 0;
  await runCatalogSeeders();
}

/** HTTP client with a cookie jar that also keeps the session-bound CSRF token up to date. */
function client() {
  const agent = request.agent(app);
  let csrf = null;
  const api = (u) => `/api/v1${u}`;
  const boot = async () => {
    const r = await agent.post(api('/auth/refresh-csrf'));
    csrf = r.body.data.csrfToken;
  };
  const send = (method) => async (url, body, { noCsrf = false } = {}) => {
    if (!csrf && !noCsrf) await boot();
    let req = agent[method](api(url));
    if (!noCsrf) req = req.set('X-CSRF-Token', csrf);
    const res = await (method === 'get' || method === 'delete' ? req : req.send(body || {}));
    if (res.body && res.body.data && res.body.data.csrfToken) csrf = res.body.data.csrfToken;
    if (url === '/auth/logout') csrf = null;
    return res;
  };
  return {
    agent,
    get: (url) => agent.get(api(url)),
    post: send('post'),
    patch: send('patch'),
    put: send('put'),
    del: send('delete'),
    cookie: () => (agent.jar.getCookies({ domain: '127.0.0.1', path: '/api/v1', secure: false, script: false })[0] || {}).value,
    csrf: () => csrf,
    setCsrf: (t) => { csrf = t; },
  };
}

async function role(slug, clinicId = null) {
  return Role.findOne({ where: { slug, clinicId } });
}

async function createUser({ name = 'Test User', email, mobile, password = PASSWORD, status = 'active' } = {}) {
  return User.create({
    name, email, mobile, status,
    passwordHash: await bcrypt.hash(password, 4),
    emailVerifiedAt: new Date(),
  });
}

async function createClinic(name, { status = 'active' } = {}) {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const clinic = await Clinic.create({ name, slug, status, email: `${slug}@clinic.test`, country: 'India' });
  const branch = await Branch.create({ clinicId: clinic.id, name: 'Main Branch', branchCode: 'MAIN' });
  return { clinic, branch };
}

async function addMember(clinic, user, roleSlugOrId, { status = 'active', branches = [] } = {}) {
  const r = typeof roleSlugOrId === 'number' ? await Role.findByPk(roleSlugOrId) : await role(roleSlugOrId);
  const membership = await ClinicMembership.create({ userId: user.id, clinicId: clinic.id, roleId: r.id, status, joinedAt: new Date() });
  for (const b of branches) {
    // eslint-disable-next-line no-await-in-loop
    await UserBranch.create({ userId: user.id, clinicId: clinic.id, branchId: b.id });
  }
  return membership;
}

/** A clinic with an owner, a doctor and a receptionist - all with working logins. */
async function createTenant(name, suffix) {
  const { clinic, branch } = await createClinic(name);
  const owner = await createUser({ name: `${name} Owner`, email: `owner.${suffix}@test.com` });
  const doctor = await createUser({ name: `${name} Doctor`, email: `doctor.${suffix}@test.com` });
  const receptionist = await createUser({ name: `${name} Reception`, email: `reception.${suffix}@test.com` });
  const ownerM = await addMember(clinic, owner, 'clinic_owner', { branches: [branch] });
  const doctorM = await addMember(clinic, doctor, 'doctor', { branches: [branch] });
  const receptionM = await addMember(clinic, receptionist, 'receptionist', { branches: [branch] });
  return { clinic, branch, owner, doctor, receptionist, ownerM, doctorM, receptionM };
}

async function loginAs(email, password = PASSWORD, portal = 'staff') {
  const c = client();
  const res = await c.post('/auth/login', { identifier: email, password, portal });
  return { c, res };
}

const lastMessageTo = (to) => [...outbox].reverse().find((m) => m.to === to);
const lastOtp = (to) => {
  const m = lastMessageTo(to);
  const match = m && m.text.match(/\b(\d{6})\b/);
  return match ? match[1] : null;
};
const lastInviteToken = (to) => {
  const m = lastMessageTo(to);
  const match = m && m.text.match(/token=([a-f0-9]+)/);
  return match ? match[1] : null;
};

/** Cooldown would otherwise force tests to wait; backdating the row simulates the wait. */
async function skipCooldown() {
  await sequelize.query('UPDATE otp_verifications SET createdAt = DATE_SUB(createdAt, INTERVAL 5 MINUTE)');
}

module.exports = {
  app, models, sequelize, PASSWORD, resetDb, client, role, createUser, createClinic, addMember, createTenant,
  loginAs, lastOtp, lastInviteToken, lastMessageTo, skipCooldown, seedSuperAdmin, outbox, Permission, RolePermission,
};
