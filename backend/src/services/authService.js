'use strict';

const { Op } = require('sequelize');
const { env } = require('../config/environment');
const {
  sequelize, User, Clinic, Role, ClinicMembership, UserPlatformRole, UserBranch, Branch,
  PasswordResetToken,
} = require('../models');
const passwords = require('./passwordService');
const otpService = require('./otpService');
const sessions = require('./sessionService');
const permissionService = require('./permissionService');
const mfaService = require('./mfaService');
const audit = require('./auditService');
const { parseIdentifier } = require('../utils/identifiers');
const { generateToken, hashToken } = require('../utils/tokenGenerator');
const { badRequest, unauthorized, forbidden, AppError } = require('../utils/errors');
const { AUDIT, PORTAL, SYSTEM_ROLE, OTP_PURPOSE, USER_STATUS } = require('../utils/constants');

const GENERIC_LOGIN_ERROR = 'Invalid credentials';
const GENERIC_RESET_MESSAGE = 'If an eligible account exists, password reset instructions have been sent.';

const DASHBOARDS = {
  [SYSTEM_ROLE.SUPER_ADMIN]: '/super-admin/dashboard',
  [SYSTEM_ROLE.PATIENT]: '/patient/dashboard',
  [SYSTEM_ROLE.CLINIC_OWNER]: '/clinic/dashboard',
  [SYSTEM_ROLE.CLINIC_MANAGER]: '/clinic/dashboard',
  [SYSTEM_ROLE.BRANCH_MANAGER]: '/branch/dashboard',
  [SYSTEM_ROLE.DOCTOR]: '/doctor/dashboard',
  [SYSTEM_ROLE.RECEPTIONIST]: '/reception/dashboard',
  [SYSTEM_ROLE.NURSE]: '/nurse/dashboard',
  [SYSTEM_ROLE.PHARMACIST]: '/pharmacist/dashboard',
  [SYSTEM_ROLE.LAB_TECHNICIAN]: '/lab/dashboard',
  [SYSTEM_ROLE.ACCOUNTANT]: '/accountant/dashboard',
};
const CUSTOM_ROLE_DASHBOARD = '/custom/dashboard';

/* ------------------------------------------------------------------ lookups */

async function findUserByIdentifier(parsed) {
  if (!parsed) return null;
  return User.findOne({ where: parsed.type === 'email' ? { email: parsed.value } : { mobile: parsed.value } });
}

async function loadPlatformRoles(userId) {
  const rows = await UserPlatformRole.findAll({ where: { userId }, include: [{ model: Role, as: 'role' }] });
  return rows.map((r) => r.role).filter((r) => r && r.isActive);
}

async function loadMemberships(userId) {
  return ClinicMembership.findAll({
    where: { userId, status: { [Op.in]: ['active', 'suspended', 'pending'] } },
    include: [{ model: Clinic, as: 'clinic' }, { model: Role, as: 'role' }],
    order: [['id', 'ASC']],
  });
}

const isEligible = (m) => m.status === 'active' && m.clinic && m.clinic.status === 'active' && m.role && m.role.isActive;

function serializeMembership(m, branchesByClinic) {
  return {
    id: m.id,
    clinicId: m.clinicId,
    clinicName: m.clinic.name,
    clinicSlug: m.clinic.slug,
    clinicStatus: m.clinic.status,
    clinicLogoUrl: null,
    roleId: m.roleId,
    roleName: m.role.name,
    roleSlug: m.role.slug,
    roleType: m.role.roleType,
    status: m.status,
    branches: branchesByClinic.get(m.clinicId) || [],
  };
}

function dashboardFor({ portal, activeMembership, isSuperAdmin, isPatient, requiresClinicSelection }) {
  if (portal === PORTAL.ADMIN && isSuperAdmin) return DASHBOARDS[SYSTEM_ROLE.SUPER_ADMIN];
  if (portal === PORTAL.PATIENT && isPatient) return DASHBOARDS[SYSTEM_ROLE.PATIENT];
  if (requiresClinicSelection) return '/select-clinic';
  if (activeMembership) return DASHBOARDS[activeMembership.role.slug] || CUSTOM_ROLE_DASHBOARD;
  if (isSuperAdmin) return DASHBOARDS[SYSTEM_ROLE.SUPER_ADMIN];
  return '/unauthorized';
}

/**
 * Builds the authorisation snapshot returned by login, /me and clinic selection.
 * Everything here is derived from the database + server-side session, never from client input.
 */
async function buildAuthState(user, sessionData) {
  const [platformRoles, memberships] = await Promise.all([loadPlatformRoles(user.id), loadMemberships(user.id)]);
  const eligible = memberships.filter(isEligible);

  const branchRows = eligible.length
    ? await UserBranch.findAll({
        where: { userId: user.id, clinicId: { [Op.in]: eligible.map((m) => m.clinicId) } },
        include: [{ model: Branch, as: 'branch' }],
      })
    : [];
  const branchesByClinic = new Map();
  branchRows.forEach((row) => {
    if (!row.branch || row.branch.status !== 'active') return;
    const list = branchesByClinic.get(row.clinicId) || [];
    list.push({ id: row.branch.id, name: row.branch.name, branchCode: row.branch.branchCode });
    branchesByClinic.set(row.clinicId, list);
  });

  const portal = sessionData.portal;
  const isSuperAdmin = platformRoles.some((r) => r.slug === SYSTEM_ROLE.SUPER_ADMIN);
  const isPatient = platformRoles.some((r) => r.slug === SYSTEM_ROLE.PATIENT);

  let activeMembership = null;
  if (sessionData.activeMembershipId) {
    activeMembership = eligible.find((m) => m.id === sessionData.activeMembershipId && m.clinicId === sessionData.activeClinicId) || null;
  }

  const clinicPortal = portal === PORTAL.STAFF;
  const requiresClinicSelection = clinicPortal && !activeMembership && eligible.length > 0 && !(isSuperAdmin && eligible.length === 0);

  let permissions = [];
  let branchAccess = { allBranches: false, branchIds: [] };
  if (activeMembership) {
    permissions = await permissionService.permissionsOfRole(activeMembership.roleId);
    branchAccess = await permissionService.branchAccessFor({
      userId: user.id,
      clinicId: activeMembership.clinicId,
      permissions: new Set(permissions),
    });
  } else if (isSuperAdmin) {
    const adminRole = platformRoles.find((r) => r.slug === SYSTEM_ROLE.SUPER_ADMIN);
    permissions = await permissionService.permissionsOfRole(adminRole.id);
  }

  return {
    user: user.toSafeJSON(),
    portal,
    platformRoles: platformRoles.map((r) => r.slug),
    isSuperAdmin,
    isPatient,
    memberships: eligible.map((m) => serializeMembership(m, branchesByClinic)),
    activeClinic: activeMembership
      ? { id: activeMembership.clinic.id, name: activeMembership.clinic.name, slug: activeMembership.clinic.slug, status: activeMembership.clinic.status, timeZone: activeMembership.clinic.timeZone || 'UTC' }
      : null,
    activeMembership: activeMembership
      ? {
          id: activeMembership.id,
          roleId: activeMembership.roleId,
          roleSlug: activeMembership.role.slug,
          roleName: activeMembership.role.name,
          roleType: activeMembership.role.roleType,
        }
      : null,
    permissions,
    branchAccess,
    requiresClinicSelection,
    dashboardPath: dashboardFor({ portal, activeMembership, isSuperAdmin, isPatient, requiresClinicSelection }),
    _eligible: eligible,
  };
}

const publicState = (state) => {
  const { _eligible, ...rest } = state;
  return rest;
};

/* -------------------------------------------------------------------- login */

async function recordFailedLogin(user, req) {
  const attempts = user.failedLoginAttempts + 1;
  const patch = { failedLoginAttempts: attempts };
  let locked = false;
  if (attempts >= env.security.maxFailedLogins) {
    patch.lockedUntil = new Date(Date.now() + env.security.lockMinutes * 60 * 1000);
    patch.failedLoginAttempts = 0;
    locked = true;
  }
  await user.update(patch);
  await audit.log({ userId: user.id, action: locked ? AUDIT.LOGIN_LOCKED : AUDIT.LOGIN_FAILED, entityType: 'user', entityId: user.id, req });
}

function assertAccountUsable(user) {
  if (user.status === USER_STATUS.SUSPENDED) {
    throw new AppError(403, 'Your account has been suspended. Please contact support.', { code: 'ACCOUNT_SUSPENDED' });
  }
  if (user.status !== USER_STATUS.ACTIVE) {
    throw new AppError(403, 'Your account is not active.', { code: 'ACCOUNT_INACTIVE' });
  }
}

/** Decides which session context the user may enter through the requested portal. */
async function resolveEntry(user, portal) {
  const state = await buildAuthState(user, { portal, activeClinicId: null, activeMembershipId: null });

  if (portal === PORTAL.ADMIN) {
    if (!state.isSuperAdmin) throw forbidden('You are not authorised to use the administration portal', { code: 'PORTAL_NOT_ALLOWED' });
    return { activeMembership: null, state };
  }
  if (portal === PORTAL.PATIENT) {
    if (!state.isPatient) throw forbidden('This login is for patients. Please use the staff login.', { code: 'PORTAL_NOT_ALLOWED' });
    return { activeMembership: null, state };
  }

  // staff portal
  if (state._eligible.length === 1) return { activeMembership: state._eligible[0], state };
  if (state._eligible.length > 1) return { activeMembership: null, state };
  if (state.isSuperAdmin) return { activeMembership: null, state };

  const all = await loadMemberships(user.id);
  if (all.some((m) => m.status === 'active' && m.clinic.status === 'pending')) {
    throw forbidden('Your clinic registration is awaiting approval.', { code: 'CLINIC_PENDING' });
  }
  if (all.some((m) => m.status === 'active' && ['suspended', 'rejected'].includes(m.clinic.status))) {
    throw forbidden('Your clinic is currently not active. Please contact support.', { code: 'CLINIC_SUSPENDED' });
  }
  if (all.some((m) => m.status === 'suspended')) {
    throw forbidden('Your access to this clinic has been suspended.', { code: 'MEMBERSHIP_SUSPENDED' });
  }
  throw forbidden('No active clinic access is available for this account.', { code: 'NO_CLINIC_ACCESS' });
}

async function completeLogin(req, user, portal) {
  const { activeMembership } = await resolveEntry(user, portal);
  await user.update({ lastLoginAt: new Date(), failedLoginAttempts: 0, lockedUntil: null });
  const csrfToken = await sessions.startSession(req, {
    user,
    portal,
    activeClinicId: activeMembership ? activeMembership.clinicId : null,
    activeMembershipId: activeMembership ? activeMembership.id : null,
  });
  const state = await buildAuthState(user, req.session);
  await audit.log({
    userId: user.id,
    clinicId: activeMembership ? activeMembership.clinicId : null,
    action: AUDIT.LOGIN_SUCCESS,
    entityType: 'user',
    entityId: user.id,
    req,
    metadata: { portal },
  });
  return { state: publicState(state), csrfToken };
}

async function login(req, { identifier, password, portal = PORTAL.STAFF }) {
  const parsed = parseIdentifier(identifier);
  const user = await findUserByIdentifier(parsed);

  if (user && user.lockedUntil && new Date(user.lockedUntil) > new Date()) {
    throw new AppError(429, 'Too many failed attempts. Please try again later or reset your password.', { code: 'ACCOUNT_LOCKED' });
  }

  // Always run bcrypt (against a dummy hash when needed) so timing does not reveal account existence.
  const passwordOk = await passwords.comparePassword(password, user && user.passwordHash);
  if (!user || !passwordOk) {
    if (user) await recordFailedLogin(user, req);
    throw unauthorized(GENERIC_LOGIN_ERROR, { code: 'INVALID_CREDENTIALS' });
  }
  assertAccountUsable(user);
  // The role comes from the database. A platform administrator using the shared staff
  // login enters the platform portal without needing clinic membership.
  const heldPlatformRoles = await loadPlatformRoles(user.id);
  if (portal === PORTAL.STAFF && heldPlatformRoles.some((r) => r.slug === SYSTEM_ROLE.SUPER_ADMIN)) {
    portal = PORTAL.ADMIN;
  }
  if (portal === PORTAL.ADMIN && user.mfaEnabledAt) {
    await resolveEntry(user, portal); // only genuine super admins get as far as the MFA prompt
    await sessions.regenerate(req);
    req.session.mfaPending = { userId: user.id, portal, at: Date.now(), attempts: 0 };
    const csrfToken = sessions.ensureCsrfToken(req);
    await sessions.save(req);
    return { mfaRequired: true, csrfToken };
  }
  return completeLogin(req, user, portal);
}

/** Login step 2 for accounts with MFA enabled. */
async function verifyMfaLogin(req, { code }) {
  const pendingUserId = req.session && req.session.mfaPending && req.session.mfaPending.userId;
  const user = pendingUserId ? await User.findByPk(pendingUserId) : null;
  const pending = await mfaService.consumeChallenge(req, user, code);
  assertAccountUsable(user);
  return completeLogin(req, user, pending.portal);
}

/** Passwordless patient login (when enabled): OTP is checked, then the normal session flow is used. */
async function loginWithOtp(req, { identifier, otp }) {
  if (!env.features.patientOtpLogin) throw forbidden('OTP login is not enabled', { code: 'OTP_LOGIN_DISABLED' });
  const parsed = parseIdentifier(identifier);
  if (!parsed) throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });
  await otpService.verify({ identifier: parsed.value, purpose: OTP_PURPOSE.LOGIN, otp });
  const found = await findUserByIdentifier(parsed);
  if (!found) throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });
  const patientRole = await Role.findOne({ where: { slug: SYSTEM_ROLE.PATIENT, scope: 'platform' } });
  const patientRoleLink = patientRole && await UserPlatformRole.findOne({ where: { userId: found.id, roleId: patientRole.id } });
  if (!patientRoleLink) throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });

  let activated = false;
  const user = await sequelize.transaction(async (transaction) => {
    const lockedUser = await User.findByPk(found.id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!lockedUser || ![USER_STATUS.ACTIVE, USER_STATUS.PENDING].includes(lockedUser.status)) {
      if (lockedUser) assertAccountUsable(lockedUser);
      throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });
    }
    const verified = await otpService.consumeVerified({ identifier: parsed.value, purpose: OTP_PURPOSE.LOGIN, transaction });
    if (verified.userId !== lockedUser.id) throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });
    const contactPatch = parsed.type === 'email' ? { emailVerifiedAt: lockedUser.emailVerifiedAt || new Date() } : { mobileVerifiedAt: lockedUser.mobileVerifiedAt || new Date() };
    activated = lockedUser.status === USER_STATUS.PENDING;
    await lockedUser.update({ ...contactPatch, ...(activated ? { status: USER_STATUS.ACTIVE } : {}) }, { transaction });
    if (activated) await audit.log({ userId: lockedUser.id, action: 'patient.account.activated', entityType: 'patient', entityId: lockedUser.id, req, transaction, metadata: { verificationMethod: 'otp', contactType: parsed.type } });
    return lockedUser;
  });
  return completeLogin(req, user, PORTAL.PATIENT);
}

async function sendLoginOtp({ identifier, suppressCooldown = true }) {
  const parsed = parseIdentifier(identifier);
  if (!env.features.patientOtpLogin || !parsed) return null;
  const user = await findUserByIdentifier(parsed);
  if (!user || ![USER_STATUS.ACTIVE, USER_STATUS.PENDING].includes(user.status)) return null;
  const roles = await loadPlatformRoles(user.id);
  if (!roles.some((r) => r.slug === SYSTEM_ROLE.PATIENT)) return null;
  try {
    return await otpService.issue({ identifier: parsed.value, purpose: OTP_PURPOSE.LOGIN, userId: user.id });
  } catch (err) {
    if (suppressCooldown && err.code === 'OTP_COOLDOWN') return { delivered: true, deliveryMode: 'cooldown', resendAfterSeconds: err.errors?.[0]?.retryAfterSeconds };
    throw err;
  }
}

async function logout(req, res) {
  const userId = req.session && req.session.userId;
  const clinicId = req.session && req.session.activeClinicId;
  await sessions.endSession(req, res);
  if (userId) await audit.log({ userId, clinicId, action: AUDIT.LOGOUT, entityType: 'user', entityId: userId, req });
}

/* ------------------------------------------------------------ clinic select */

async function selectClinic(req, user, clinicId) {
  const id = Number(clinicId);
  if (!Number.isInteger(id) || id <= 0) throw badRequest('A valid clinicId is required');
  const state = await buildAuthState(user, req.session);
  const membership = state._eligible.find((m) => m.clinicId === id);
  if (!membership) {
    // same response whether the clinic exists or not
    throw forbidden('You do not have access to this clinic', { code: 'CLINIC_NOT_ALLOWED' });
  }
  // session rotation on privilege / context change
  const portal = req.session.portal === PORTAL.PATIENT ? PORTAL.STAFF : req.session.portal;
  if (req.session.portal === PORTAL.PATIENT || req.session.portal === PORTAL.ADMIN) {
    throw forbidden('Clinic selection is only available on the staff portal', { code: 'PORTAL_NOT_ALLOWED' });
  }
  const csrfToken = await sessions.startSession(req, {
    user,
    portal,
    activeClinicId: membership.clinicId,
    activeMembershipId: membership.id,
  });
  const next = await buildAuthState(user, req.session);
  await audit.log({ userId: user.id, clinicId: membership.clinicId, action: AUDIT.CLINIC_SELECTED, entityType: 'clinic', entityId: membership.clinicId, req });
  return { state: publicState(next), csrfToken };
}

/* ---------------------------------------------------------------- passwords */

async function changePassword(req, user, { currentPassword, newPassword, confirmPassword }) {
  if (!(await passwords.comparePassword(currentPassword, user.passwordHash))) {
    throw badRequest('Current password is incorrect', { code: 'INVALID_CURRENT_PASSWORD', errors: [{ field: 'currentPassword', message: 'Current password is incorrect' }] });
  }
  passwords.assertStrongPassword(newPassword, confirmPassword);
  if (await passwords.comparePassword(newPassword, user.passwordHash)) {
    throw badRequest('New password must be different from the current password', { code: 'PASSWORD_REUSED' });
  }
  await user.update({
    passwordHash: await passwords.hashPassword(newPassword),
    sessionVersion: user.sessionVersion + 1, // invalidates every other session of this user
  });
  // keep this device signed in with a rotated session
  const { portal, activeClinicId, activeMembershipId } = req.session;
  const csrfToken = await sessions.startSession(req, { user, portal, activeClinicId, activeMembershipId });
  await audit.log({ userId: user.id, clinicId: activeClinicId, action: AUDIT.PASSWORD_CHANGED, entityType: 'user', entityId: user.id, req });
  return { csrfToken };
}

async function requestPasswordReset(req, { identifier }) {
  const parsed = parseIdentifier(identifier);
  const user = await findUserByIdentifier(parsed);
  if (user && user.passwordHash && user.status === USER_STATUS.ACTIVE) {
    try {
      await otpService.issue({ identifier: parsed.value, purpose: OTP_PURPOSE.PASSWORD_RESET, userId: user.id });
      await audit.log({ userId: user.id, action: AUDIT.PASSWORD_RESET_REQUESTED, entityType: 'user', entityId: user.id, req });
    } catch (err) {
      // cooldown etc. must look identical to success so the endpoint cannot be used to probe accounts
      if (err.code !== 'OTP_COOLDOWN') throw err;
    }
  }
  return GENERIC_RESET_MESSAGE;
}

/** Step 2 of recovery: a correct OTP is exchanged (once) for a short-lived reset token. */
async function verifyResetOtp(req, { identifier, otp }) {
  const parsed = parseIdentifier(identifier);
  if (!parsed) throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });
  await otpService.verify({ identifier: parsed.value, purpose: OTP_PURPOSE.PASSWORD_RESET, otp });
  await otpService.consumeVerified({ identifier: parsed.value, purpose: OTP_PURPOSE.PASSWORD_RESET });
  const user = await findUserByIdentifier(parsed);
  if (!user || user.status !== USER_STATUS.ACTIVE) throw badRequest('Invalid or expired code', { code: 'OTP_INVALID' });

  const resetToken = generateToken(32);
  const expiresAt = new Date(Date.now() + env.passwordResetExpiryMinutes * 60 * 1000);
  await sequelize.transaction(async (transaction) => {
    await PasswordResetToken.update({ usedAt: new Date() }, { where: { userId: user.id, usedAt: null }, transaction });
    await PasswordResetToken.create({ userId: user.id, tokenHash: hashToken(resetToken), expiresAt }, { transaction });
  });
  await audit.log({ userId: user.id, action: AUDIT.OTP_VERIFIED, entityType: 'user', entityId: user.id, req, metadata: { purpose: OTP_PURPOSE.PASSWORD_RESET } });
  return { resetToken, expiresAt };
}

async function resetPassword(req, { resetToken, newPassword, confirmPassword }) {
  passwords.assertStrongPassword(newPassword, confirmPassword);
  const row = await PasswordResetToken.findOne({ where: { tokenHash: hashToken(resetToken || '') } });
  if (!row || row.usedAt || new Date(row.expiresAt) < new Date()) {
    throw badRequest('This reset link is invalid or has expired. Please start again.', { code: 'RESET_TOKEN_INVALID' });
  }
  const user = await User.findByPk(row.userId);
  if (!user || user.status !== USER_STATUS.ACTIVE) {
    throw badRequest('This reset link is invalid or has expired. Please start again.', { code: 'RESET_TOKEN_INVALID' });
  }
  const passwordHash = await passwords.hashPassword(newPassword);
  await sequelize.transaction(async (transaction) => {
    // claim the token atomically so two parallel requests cannot both use it
    const [claimed] = await PasswordResetToken.update(
      { usedAt: new Date() },
      { where: { id: row.id, usedAt: null }, transaction }
    );
    if (!claimed) throw badRequest('This reset link is invalid or has expired. Please start again.', { code: 'RESET_TOKEN_INVALID' });
    await user.update(
      { passwordHash, sessionVersion: user.sessionVersion + 1, failedLoginAttempts: 0, lockedUntil: null },
      { transaction }
    );
    await audit.log({ userId: user.id, action: AUDIT.PASSWORD_RESET_COMPLETED, entityType: 'user', entityId: user.id, req, transaction });
  });
  return true;
}

/* ------------------------------------------------- email / mobile verification */

async function sendVerificationOtp(user, channel) {
  const identifier = channel === 'email' ? user.email : user.mobile;
  if (!identifier) throw badRequest(`No ${channel} is set on this account`, { code: 'NO_IDENTIFIER' });
  const purpose = channel === 'email' ? OTP_PURPOSE.EMAIL_VERIFICATION : OTP_PURPOSE.MOBILE_VERIFICATION;
  return otpService.issue({ identifier, purpose, userId: user.id });
}

async function verifyContact(req, user, channel, otp) {
  const identifier = channel === 'email' ? user.email : user.mobile;
  if (!identifier) throw badRequest(`No ${channel} is set on this account`, { code: 'NO_IDENTIFIER' });
  const purpose = channel === 'email' ? OTP_PURPOSE.EMAIL_VERIFICATION : OTP_PURPOSE.MOBILE_VERIFICATION;
  await otpService.verify({ identifier, purpose, otp });
  await otpService.consumeVerified({ identifier, purpose });
  await user.update(channel === 'email' ? { emailVerifiedAt: new Date() } : { mobileVerifiedAt: new Date() });
  await audit.log({
    userId: user.id,
    action: channel === 'email' ? AUDIT.EMAIL_VERIFIED : AUDIT.MOBILE_VERIFIED,
    entityType: 'user',
    entityId: user.id,
    req,
  });
}

module.exports = {
  GENERIC_RESET_MESSAGE,
  findUserByIdentifier,
  loadPlatformRoles,
  buildAuthState,
  publicState,
  login,
  verifyMfaLogin,
  loginWithOtp,
  sendLoginOtp,
  logout,
  selectClinic,
  changePassword,
  requestPasswordReset,
  verifyResetOtp,
  resetPassword,
  sendVerificationOtp,
  verifyContact,
  completeLogin,
};
