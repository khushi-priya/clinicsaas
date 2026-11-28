'use strict';

const USER_STATUS = Object.freeze({
  ACTIVE: 'active',
  INACTIVE: 'inactive',
  SUSPENDED: 'suspended',
  PENDING: 'pending',
});

const CLINIC_STATUS = Object.freeze({
  PENDING: 'pending',
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  REJECTED: 'rejected',
});

const MEMBERSHIP_STATUS = Object.freeze({
  PENDING: 'pending', // invited, not accepted yet
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  REMOVED: 'removed', // invitation revoked / employee removed
});

const INVITATION_STATUS = Object.freeze({
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  EXPIRED: 'expired',
  REVOKED: 'revoked',
  CANCELLED: 'cancelled',
});

const OTP_PURPOSE = Object.freeze({
  REGISTRATION: 'registration',
  LOGIN: 'login',
  PASSWORD_RESET: 'password_reset',
  EMAIL_VERIFICATION: 'email_verification',
  MOBILE_VERIFICATION: 'mobile_verification',
});

const ROLE_SCOPE = Object.freeze({ PLATFORM: 'platform', CLINIC: 'clinic' });
const ROLE_TYPE = Object.freeze({ SYSTEM: 'system', CUSTOM: 'custom' });

const SYSTEM_ROLE = Object.freeze({
  SUPER_ADMIN: 'super_admin',
  PATIENT: 'patient',
  CLINIC_OWNER: 'clinic_owner',
  DOCTOR: 'doctor',
  RECEPTIONIST: 'receptionist',
  NURSE: 'nurse',
  PHARMACIST: 'pharmacist',
  LAB_TECHNICIAN: 'lab_technician',
  ACCOUNTANT: 'accountant',
  CLINIC_MANAGER: 'clinic_manager',
  BRANCH_MANAGER: 'branch_manager',
});

// System roles that exist inside a clinic and may be assigned to employees.
const CLINIC_SYSTEM_ROLES = [
  SYSTEM_ROLE.CLINIC_OWNER,
  SYSTEM_ROLE.DOCTOR,
  SYSTEM_ROLE.RECEPTIONIST,
  SYSTEM_ROLE.NURSE,
  SYSTEM_ROLE.PHARMACIST,
  SYSTEM_ROLE.LAB_TECHNICIAN,
  SYSTEM_ROLE.ACCOUNTANT,
  SYSTEM_ROLE.CLINIC_MANAGER,
  SYSTEM_ROLE.BRANCH_MANAGER,
];

// Roles that can never be handed out through employee invitation / role assignment.
const NON_ASSIGNABLE_ROLE_SLUGS = [SYSTEM_ROLE.CLINIC_OWNER];

const PORTAL = Object.freeze({ STAFF: 'staff', ADMIN: 'admin', PATIENT: 'patient' });

const AUDIT = Object.freeze({
  LOGIN_SUCCESS: 'auth.login.success',
  LOGIN_FAILED: 'auth.login.failed',
  LOGIN_LOCKED: 'auth.login.locked',
  LOGOUT: 'auth.logout',
  CLINIC_SELECTED: 'auth.clinic.selected',
  PASSWORD_CHANGED: 'auth.password.changed',
  PASSWORD_RESET_REQUESTED: 'auth.password.reset_requested',
  PASSWORD_RESET_COMPLETED: 'auth.password.reset_completed',
  OTP_SENT: 'auth.otp.sent',
  OTP_VERIFIED: 'auth.otp.verified',
  OTP_FAILED: 'auth.otp.failed',
  EMAIL_VERIFIED: 'auth.email.verified',
  MOBILE_VERIFIED: 'auth.mobile.verified',
  CLINIC_REGISTERED: 'clinic.registered',
  CLINIC_STATUS_CHANGED: 'clinic.status.changed',
  CLINIC_APPROVED: 'clinic.approved',
  CLINIC_REJECTED: 'clinic.rejected',
  CLINIC_SUSPENDED: 'clinic.suspended',
  CLINIC_REACTIVATED: 'clinic.reactivated',
  CLINIC_UPDATED: 'clinic.updated',
  CLINIC_CREATED: 'clinic.created',
  PATIENT_REGISTERED: 'patient.registered',
  EMPLOYEE_INVITED: 'employee.invited',
  EMPLOYEE_INVITATION_RESENT: 'employee.invitation.resent',
  EMPLOYEE_INVITATION_REVOKED: 'employee.invitation.revoked',
  EMPLOYEE_INVITATION_ACCEPTED: 'employee.invitation.accepted',
  EMPLOYEE_UPDATED: 'employee.updated',
  EMPLOYEE_STATUS_CHANGED: 'employee.status.changed',
  EMPLOYEE_ACCESS_REMOVED: 'employee.access.removed',
  ROLE_CREATED: 'role.created',
  ROLE_UPDATED: 'role.updated',
  ROLE_PERMISSIONS_CHANGED: 'role.permissions.changed',
  ROLE_STATUS_CHANGED: 'role.status.changed',
  ROLE_DELETED: 'role.deleted',
  MFA_ENABLED: 'auth.mfa.enabled',
  MFA_DISABLED: 'auth.mfa.disabled',
  MFA_FAILED: 'auth.mfa.failed',
  BRANCH_CREATED: 'branch.created',
  BRANCH_UPDATED: 'branch.updated',
  BRANCH_DEACTIVATED: 'branch.deactivated',
  BRANCH_REACTIVATED: 'branch.reactivated',
  BRANCH_MANAGER_ASSIGNED: 'branch.manager.assigned',
  CLINIC_PROFILE_UPDATED: 'clinic.profile.updated',
  CLINIC_SETTINGS_UPDATED: 'clinic.settings.updated',
  CLINIC_WORKING_HOURS_UPDATED: 'clinic.working_hours.updated',
  DOCTOR_PROFILE_UPDATED: 'doctor.profile.updated',
  BILLING_SETTINGS_UPDATED: 'billing.settings.updated',
  SERVICE_CREATED: 'service.created',
  SERVICE_UPDATED: 'service.updated',
  PACKAGE_CREATED: 'package.created',
  PACKAGE_UPDATED: 'package.updated',
  MEDIA_UPLOADED: 'media.uploaded',
  MEDIA_DELETED: 'media.deleted',
  CLINIC_CATEGORY_CREATED: 'clinic_category.created',
  CLINIC_CATEGORY_UPDATED: 'clinic_category.updated',
  CLINIC_CATEGORY_STATUS_CHANGED: 'clinic_category.status.changed',
  CLINIC_CATEGORY_DELETED: 'clinic_category.deleted',
  PLATFORM_USER_UPDATED: 'platform_user.updated',
  PLATFORM_USER_STATUS_CHANGED: 'platform_user.status.changed',
  PLATFORM_USER_DELETED: 'platform_user.deleted',
});

module.exports = {
  USER_STATUS,
  CLINIC_STATUS,
  MEMBERSHIP_STATUS,
  INVITATION_STATUS,
  OTP_PURPOSE,
  ROLE_SCOPE,
  ROLE_TYPE,
  SYSTEM_ROLE,
  CLINIC_SYSTEM_ROLES,
  NON_ASSIGNABLE_ROLE_SLUGS,
  PORTAL,
  AUDIT,
};
