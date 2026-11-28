'use strict';

const { Op } = require('sequelize');
const { env } = require('../config/environment');
const {
  sequelize, User, Clinic, Branch, Role, ClinicMembership, UserPlatformRole, PatientProfile, ClinicApprovalRequest, ClinicCategory, ClinicSpeciality,
} = require('../models');
const passwords = require('./passwordService');
const otpService = require('./otpService');
const sessions = require('./sessionService');
const authService = require('./authService');
const audit = require('./auditService');
const { slugify } = require('../utils/identifiers');
const { badRequest, conflict } = require('../utils/errors');
const { AUDIT, OTP_PURPOSE, SYSTEM_ROLE, PORTAL, CLINIC_STATUS, USER_STATUS, MEMBERSHIP_STATUS } = require('../utils/constants');

async function assertContactAvailable({ email, mobile }, transaction) {
  const or = [];
  if (email) or.push({ email });
  if (mobile) or.push({ mobile });
  if (!or.length) return;
  const existing = await User.findAll({ where: { [Op.or]: or }, transaction });
  if (existing.some((u) => email && u.email === email)) {
    throw conflict('An account with this email address already exists', { code: 'EMAIL_TAKEN', errors: [{ field: 'email', message: 'Already registered' }] });
  }
  if (existing.some((u) => mobile && u.mobile === mobile)) {
    throw conflict('An account with this mobile number already exists', { code: 'MOBILE_TAKEN', errors: [{ field: 'mobile', message: 'Already registered' }] });
  }
}

async function issueSilently(args) {
  try {
    return await otpService.issue(args);
  } catch (err) {
    if (err.code === 'OTP_COOLDOWN') return { resendAfterSeconds: err.errors[0].retryAfterSeconds, alreadySent: true };
    throw err;
  }
}

async function uniqueSlug(name, transaction) {
  const base = slugify(name) || 'clinic';
  let slug = base;
  for (let i = 2; i < 500; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const taken = await Clinic.findOne({ where: { slug }, transaction, attributes: ['id'] });
    if (!taken) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

/* ------------------------------------------------------------------ clinic */

/** Steps 1-3: validates + stores the pending registration server-side and sends the verification OTP(s). */
async function initiateClinic(req, { clinic, owner }) {
  passwords.assertStrongPassword(owner.password, owner.confirmPassword);
  if (clinic.specialityIds?.length) {
    const ids = [...new Set(clinic.specialityIds)];
    const categories = await ClinicCategory.findAll({ where: { id: ids, status: 'active' }, order: [['name', 'ASC']] });
    if (categories.length !== ids.length) throw badRequest('Choose valid active clinic specialities', { code: 'INVALID_CLINIC_SPECIALITY', errors: [{ field: 'clinic.specialityIds', message: 'One or more selected specialities are unavailable' }] });
    clinic = { ...clinic, speciality: categories[0].name, additionalSpecialities: categories.slice(1).map((item) => item.name), specialityIds: ids };
  }
  await assertContactAvailable({ email: owner.email, mobile: owner.mobile });

  req.session.registration = {
    type: 'clinic',
    clinic,
    owner: { name: owner.name, email: owner.email, mobile: owner.mobile, passwordHash: await passwords.hashPassword(owner.password) },
    startedAt: Date.now(),
  };
  await sessions.save(req);

  const email = await issueSilently({ identifier: owner.email, purpose: OTP_PURPOSE.REGISTRATION });
  let mobile = null;
  if (env.features.requireMobileVerification) {
    mobile = await issueSilently({ identifier: owner.mobile, purpose: OTP_PURPOSE.REGISTRATION });
  }
  return {
    verification: {
      email: { identifier: owner.email, expiresInSeconds: env.otp.expiryMinutes * 60, resendAfterSeconds: email.resendAfterSeconds },
      mobile: mobile ? { identifier: owner.mobile, expiresInSeconds: env.otp.expiryMinutes * 60, resendAfterSeconds: mobile.resendAfterSeconds } : null,
    },
  };
}

/** Step 4: everything is created in ONE transaction - any failure rolls back the lot. */
async function completeClinic(req) {
  const reg = req.session.registration;
  if (!reg || reg.type !== 'clinic') {
    throw badRequest('Registration has not been started or has expired. Please start again.', { code: 'REGISTRATION_NOT_STARTED' });
  }
    const { clinic: clinicData, owner } = reg;

  if (!(await otpService.isVerified({ identifier: owner.email, purpose: OTP_PURPOSE.REGISTRATION }))) {
    throw badRequest('Please verify your email address first', { code: 'OTP_NOT_VERIFIED' });
  }
  if (env.features.requireMobileVerification && !(await otpService.isVerified({ identifier: owner.mobile, purpose: OTP_PURPOSE.REGISTRATION }))) {
    throw badRequest('Please verify your mobile number first', { code: 'OTP_NOT_VERIFIED' });
  }

  const result = await sequelize.transaction(async (transaction) => {
    await otpService.consumeVerified({ identifier: owner.email, purpose: OTP_PURPOSE.REGISTRATION, transaction });
    if (env.features.requireMobileVerification) {
      await otpService.consumeVerified({ identifier: owner.mobile, purpose: OTP_PURPOSE.REGISTRATION, transaction });
    }
    await assertContactAvailable({ email: owner.email, mobile: owner.mobile }, transaction);

    // The owner role is chosen by the server - the client cannot influence it.
    const ownerRole = await Role.findOne({ where: { clinicId: null, slug: SYSTEM_ROLE.CLINIC_OWNER, scope: 'clinic' }, transaction });
    if (!ownerRole) throw new Error('clinic_owner system role is not seeded');

    const now = new Date();
    const { specialityIds = [], ...clinicFields } = clinicData;
    const createdClinic = await Clinic.create(
      {
        ...clinicFields,
        slug: await uniqueSlug(clinicFields.name, transaction),
        status: env.features.clinicAutoApprove ? CLINIC_STATUS.ACTIVE : CLINIC_STATUS.PENDING,
      },
      { transaction }
    );
    if (specialityIds.length) {
      await ClinicSpeciality.bulkCreate(specialityIds.map((categoryId) => ({ clinicId: createdClinic.id, categoryId })), { transaction });
    }
    const user = await User.create(
      {
        name: owner.name,
        email: owner.email,
        mobile: owner.mobile,
        passwordHash: owner.passwordHash,
        status: env.features.clinicAutoApprove ? USER_STATUS.ACTIVE : USER_STATUS.INACTIVE,
        emailVerifiedAt: now,
        mobileVerifiedAt: env.features.requireMobileVerification ? now : null,
      },
      { transaction }
    );
    const branch = await Branch.create(
      {
        clinicId: createdClinic.id,
        name: 'Main Branch',
        branchCode: 'MAIN',
        address: clinicFields.address,
        city: clinicFields.city,
        state: clinicFields.state,
        country: clinicFields.country,
      },
      { transaction }
    );
    const membership = await ClinicMembership.create(
      { userId: user.id, clinicId: createdClinic.id, roleId: ownerRole.id, status: MEMBERSHIP_STATUS.ACTIVE, joinedAt: now },
      { transaction }
    );
    await ClinicApprovalRequest.create({
      clinicId: createdClinic.id,
      status: createdClinic.status === CLINIC_STATUS.ACTIVE ? 'approved' : 'pending',
    }, { transaction });
    await audit.log({
      userId: user.id,
      clinicId: createdClinic.id,
      action: AUDIT.CLINIC_REGISTERED,
      entityType: 'clinic',
      entityId: createdClinic.id,
      req,
      metadata: { membershipId: membership.id, branchId: branch.id, status: createdClinic.status },
      transaction,
    });
    return { clinic: createdClinic, user };
  });

  delete req.session.registration;
  await sessions.save(req);
  return {
    clinic: { id: result.clinic.id, name: result.clinic.name, slug: result.clinic.slug, status: result.clinic.status },
    awaitingApproval: result.clinic.status !== CLINIC_STATUS.ACTIVE,
  };
}

/* ----------------------------------------------------------------- patient */

function patientChannel(data) {
  return env.features.patientVerification === 'email' ? { type: 'email', identifier: data.email } : { type: 'mobile', identifier: data.mobile };
}

async function initiatePatient(req, data) {
  if (env.features.patientVerification === 'email' && !data.email) {
    throw badRequest('Email address is required to register', { code: 'VALIDATION_ERROR', errors: [{ field: 'email', message: 'Email address is required' }] });
  }
  passwords.assertStrongPassword(data.password, data.confirmPassword);
  await assertContactAvailable({ email: data.email, mobile: data.mobile });

  req.session.registration = {
    type: 'patient',
    patient: {
      name: data.name,
      mobile: data.mobile,
      email: data.email || null,
      dateOfBirth: data.dateOfBirth || null,
      gender: data.gender || 'unspecified',
      passwordHash: await passwords.hashPassword(data.password),
    },
    startedAt: Date.now(),
  };
  await sessions.save(req);

  const channel = patientChannel(req.session.registration.patient);
  const sent = await issueSilently({ identifier: channel.identifier, purpose: OTP_PURPOSE.REGISTRATION });
  return {
    verification: {
      channel: channel.type,
      identifier: channel.identifier,
      expiresInSeconds: env.otp.expiryMinutes * 60,
      resendAfterSeconds: sent.resendAfterSeconds,
      delivered: sent.delivered !== false,
      deliveryMode: sent.deliveryMode || (sent.alreadySent ? 'existing' : 'provider'),
      deliveryMessage: sent.delivered === false
        ? (sent.deliveryMode === 'console'
          ? 'SMS is not configured for phone delivery. In development, use the code printed in the backend terminal. To text real phones, configure SMS_PROVIDER=webhook, SMS_API_URL and SMS_API_KEY in backend/.env.'
          : 'The verification code could not be delivered to this phone. Check the SMS gateway configuration and try again.')
        : null,
    },
  };
}

async function completePatient(req) {
  const reg = req.session.registration;
  if (!reg || reg.type !== 'patient') {
    throw badRequest('Registration has not been started or has expired. Please start again.', { code: 'REGISTRATION_NOT_STARTED' });
  }
  const p = reg.patient;
  const channel = patientChannel(p);
  if (!(await otpService.isVerified({ identifier: channel.identifier, purpose: OTP_PURPOSE.REGISTRATION }))) {
    throw badRequest(`Please verify your ${channel.type} first`, { code: 'OTP_NOT_VERIFIED' });
  }

  const user = await sequelize.transaction(async (transaction) => {
    await otpService.consumeVerified({ identifier: channel.identifier, purpose: OTP_PURPOSE.REGISTRATION, transaction });
    await assertContactAvailable({ email: p.email, mobile: p.mobile }, transaction);

    // Patient identity is a system-defined PLATFORM role; patients never get clinic memberships.
    const patientRole = await Role.findOne({ where: { clinicId: null, slug: SYSTEM_ROLE.PATIENT, scope: 'platform' }, transaction });
    if (!patientRole) throw new Error('patient system role is not seeded');

    const now = new Date();
    const created = await User.create(
      {
        name: p.name,
        mobile: p.mobile,
        email: p.email,
        passwordHash: p.passwordHash,
        status: USER_STATUS.ACTIVE,
        mobileVerifiedAt: channel.type === 'mobile' ? now : null,
        emailVerifiedAt: channel.type === 'email' ? now : null,
      },
      { transaction }
    );
    await PatientProfile.create({ userId: created.id, dateOfBirth: p.dateOfBirth, gender: p.gender }, { transaction });
    await UserPlatformRole.create({ userId: created.id, roleId: patientRole.id }, { transaction });
    await audit.log({ userId: created.id, action: AUDIT.PATIENT_REGISTERED, entityType: 'user', entityId: created.id, req, transaction });
    return created;
  });

  // establishes the session (rotates the id, so the stored registration state is discarded)
  return authService.completeLogin(req, user, PORTAL.PATIENT);
}

module.exports = { initiateClinic, completeClinic, initiatePatient, completePatient };
