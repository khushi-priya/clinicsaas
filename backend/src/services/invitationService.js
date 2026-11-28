'use strict';

const { env } = require('../config/environment');
const {
  sequelize, Invitation, User, Clinic, Role, ClinicMembership,
} = require('../models');
const passwords = require('./passwordService');
const notifications = require('./notificationService');
const audit = require('./auditService');
const { generateToken, hashToken, isInvitationToken } = require('../utils/tokenGenerator');
const { maskEmail, maskMobile } = require('../utils/identifiers');
const { AppError, badRequest, unauthorized } = require('../utils/errors');
const { AUDIT, INVITATION_STATUS, MEMBERSHIP_STATUS, USER_STATUS } = require('../utils/constants');

const inviteLink = (token) => {
  if (!isInvitationToken(token)) throw new Error('Cannot build an invitation URL without a valid invitation token');
  const url = new URL('/accept-invitation', env.frontendUrl);
  url.searchParams.set('token', token);
  if (!url.searchParams.get('token')) throw new Error('Invitation URL token could not be constructed');
  return url.toString();
};

/** Creates an invitation inside the caller's transaction. Returns the PLAIN token once; only its hash is stored. */
async function createInvitation({ clinicId, invitedBy, user, roleId, email, mobile, expiresInHours, transaction }) {
  const token = generateToken(32);
  const expiresAt = new Date(Date.now() + (expiresInHours || env.invitationExpiryHours) * 60 * 60 * 1000);
  const invitation = await Invitation.create(
    {
      clinicId,
      invitedBy,
      userId: user.id,
      email: email || null,
      mobile: mobile || null,
      roleId,
    tokenHash: hashToken(token.toLowerCase()),
      expiresAt,
      status: INVITATION_STATUS.PENDING,
    },
    { transaction }
  );
  return { invitation, token };
}

/** Delivery happens after the transaction commits so a rollback never leaves a live link behind. */
async function deliver({ invitation, token, clinic, role, inviter }) {
  return notifications.sendInvitation({
    email: invitation.email,
    mobile: invitation.mobile,
    clinicName: clinic.name,
    roleName: role.name,
    inviterName: inviter.name,
    link: inviteLink(token),
    expiresAt: new Date(invitation.expiresAt),
  });
}

async function findByToken(token, options = {}) {
  if (!isInvitationToken(token)) return null;
  return Invitation.findOne({
    where: { tokenHash: hashToken(token.toLowerCase()) },
    include: [{ model: Clinic, as: 'clinic' }, { model: Role, as: 'role' }, { model: User, as: 'invitee' }],
    ...options,
  });
}

function assertUsable(invitation) {
  if (!invitation) throw new AppError(404, 'This invitation link is not valid.', { code: 'INVITATION_INVALID' });
  if (invitation.status === INVITATION_STATUS.ACCEPTED) {
    throw new AppError(410, 'This invitation has already been used.', { code: 'INVITATION_USED' });
  }
  if (invitation.status === INVITATION_STATUS.REVOKED) {
    throw new AppError(410, 'This invitation has been revoked.', { code: 'INVITATION_REVOKED' });
  }
  if (invitation.status === INVITATION_STATUS.CANCELLED) {
    throw new AppError(410, 'This invitation was cancelled. Ask your clinic administrator to send a new one.', { code: 'INVITATION_CANCELLED' });
  }
  if (invitation.status === INVITATION_STATUS.EXPIRED || new Date(invitation.expiresAt) < new Date()) {
    throw new AppError(410, 'This invitation has expired. Ask your clinic to send a new one.', { code: 'INVITATION_EXPIRED' });
  }
}

/** Public: lets the set-up page show who invited the user. Reveals only masked contact details. */
async function verifyToken(token) {
  const invitation = await findByToken(token);
  if (invitation && invitation.status === INVITATION_STATUS.PENDING && new Date(invitation.expiresAt) < new Date()) {
    await invitation.update({ status: INVITATION_STATUS.EXPIRED });
  }
  assertUsable(invitation);
  return {
    clinicName: invitation.clinic.name,
    roleName: invitation.role.name,
    email: maskEmail(invitation.email),
    mobile: maskMobile(invitation.mobile),
    expiresAt: invitation.expiresAt,
    requiresPassword: !invitation.invitee.passwordHash,
    requiresLogin: Boolean(invitation.invitee.passwordHash),
    inviteeName: invitation.invitee.name,
    status: invitation.status,
  };
}

async function accept(req, { token, password, confirmPassword, name }) {
  const result = await sequelize.transaction(async (transaction) => {
    if (!isInvitationToken(token)) throw new AppError(404, 'This invitation link is not valid.', { code: 'INVITATION_INVALID' });
    const invitation = await Invitation.findOne({
      where: { tokenHash: hashToken(token.toLowerCase()) },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (invitation && invitation.status === INVITATION_STATUS.PENDING && new Date(invitation.expiresAt) < new Date()) {
      await invitation.update({ status: INVITATION_STATUS.EXPIRED }, { transaction });
    }
    assertUsable(invitation);

    const user = await User.findByPk(invitation.userId, { transaction, lock: transaction.LOCK.UPDATE });
    const membership = await ClinicMembership.findOne({
      where: { userId: invitation.userId, clinicId: invitation.clinicId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!user || !membership) {
      throw new AppError(410, 'This invitation is no longer valid.', { code: 'INVITATION_INVALID' });
    }
    if (membership.status === MEMBERSHIP_STATUS.ACTIVE) {
      throw new AppError(410, 'This employee account is already activated.', { code: 'INVITATION_ACCOUNT_ACTIVE' });
    }
    if (membership.status !== MEMBERSHIP_STATUS.PENDING || membership.roleId !== invitation.roleId) {
      throw new AppError(410, 'This invitation is no longer valid.', { code: 'INVITATION_INVALID' });
    }
    if (user.status === USER_STATUS.SUSPENDED) {
      throw new AppError(403, 'This account has been suspended.', { code: 'ACCOUNT_SUSPENDED' });
    }

    const now = new Date();
    const userPatch = {};
    if (user.passwordHash) {
      // Existing account: the token alone must not let anyone act as that user.
      if (!req.session || req.session.userId !== user.id) {
        throw unauthorized('This invitation belongs to an existing account. Log in to that account, then accept the invitation.', { code: 'LOGIN_REQUIRED' });
      }
    } else {
      if (!password) throw badRequest('Please choose a password', { code: 'VALIDATION_ERROR', errors: [{ field: 'password', message: 'Password is required' }] });
      passwords.assertStrongPassword(password, confirmPassword);
      userPatch.passwordHash = await passwords.hashPassword(password);
      userPatch.status = USER_STATUS.ACTIVE;
      if (name) userPatch.name = name;
    }
    // The invitation reached the person through that channel, which proves they control it.
    if (invitation.email && invitation.email === user.email) userPatch.emailVerifiedAt = user.emailVerifiedAt || now;
    if (!invitation.email && invitation.mobile && invitation.mobile === user.mobile) userPatch.mobileVerifiedAt = user.mobileVerifiedAt || now;
    if (Object.keys(userPatch).length) await user.update(userPatch, { transaction });

    await membership.update({ status: MEMBERSHIP_STATUS.ACTIVE, joinedAt: now }, { transaction });
    await invitation.update({ status: INVITATION_STATUS.ACCEPTED, acceptedAt: now }, { transaction });
    await audit.log({
      userId: user.id,
      clinicId: invitation.clinicId,
      action: AUDIT.EMPLOYEE_INVITATION_ACCEPTED,
      entityType: 'invitation',
      entityId: invitation.id,
      req,
      transaction,
    });
    return { clinicId: invitation.clinicId, userId: user.id };
  });
  return result;
}

module.exports = { createInvitation, deliver, verifyToken, accept, inviteLink };
