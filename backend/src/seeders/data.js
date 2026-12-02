'use strict';

const { SYSTEM_ROLE, ROLE_SCOPE } = require('../utils/constants');

/** Permission catalog. Module operations (patients, billing ...) are only *names* here - no modules are built. */
const PERMISSIONS = [
  ['patients.view', 'View patients', 'patients'],
  ['patients.create', 'Create patients', 'patients'],
  ['patients.update', 'Update patients', 'patients'],
  ['patients.delete', 'Delete patients', 'patients'],

  ['appointments.view', 'View appointments', 'appointments'],
  ['appointments.create', 'Create appointments', 'appointments'],
  ['appointments.update', 'Update appointments', 'appointments'],
  ['appointments.cancel', 'Cancel appointments', 'appointments'],
  ['appointments.reschedule', 'Reschedule appointments', 'appointments'],

  ['queue.view', 'View waiting queue', 'queue'],
  ['queue.update', 'Update queue status', 'queue'],
  ['queue.call', 'Call the next patient', 'queue'],
  ['queue.skip', 'Skip a queue entry', 'queue'],

  ['consultations.view', 'View consultations', 'consultations'],
  ['consultations.create', 'Create consultations', 'consultations'],
  ['consultations.update', 'Update consultations', 'consultations'],
  ['consultations.finalize', 'Finalize consultations', 'consultations'],
  ['medical_records.view', 'View patient medical records', 'medical_records'],
  ['medical_records.create', 'Create patient medical records', 'medical_records'],
  ['medical_records.update', 'Update patient medical records', 'medical_records'],
  ['medical_records.history.view', 'View longitudinal medical history', 'medical_records'],
  ['medical_records.documents.view', 'View patient medical documents', 'medical_records'],
  ['medical_records.documents.upload', 'Upload patient medical documents', 'medical_records'],
  ['medical_records.documents.delete', 'Delete patient medical documents', 'medical_records'],
  ['medical_records.documents.preview', 'Preview patient medical documents', 'medical_records'],
  ['medical_records.documents.archive', 'Archive patient medical documents', 'medical_records'],
  ['medical_records.documents.restore', 'Restore archived patient medical documents', 'medical_records'],
  ['medical_records.documents.release', 'Release patient documents to the portal', 'medical_records'],
  ['medical_records.documents.audit.view', 'View patient document audit history', 'medical_records'],
  ['medical_records.documents.finalize', 'Finalize medical documents', 'medical_records'],

  ['prescriptions.view', 'View prescriptions', 'prescriptions'],
  ['prescriptions.create', 'Create prescriptions', 'prescriptions'],
  ['prescriptions.update', 'Update prescriptions', 'prescriptions'],
  ['prescriptions.delete', 'Delete prescriptions', 'prescriptions'],

  ['billing.view', 'View billing', 'billing'],
  ['billing.create', 'Create billing records', 'billing'],
  ['billing.update', 'Update billing records', 'billing'],
  ['billing.refund', 'Refund billing records', 'billing'],
  ['payments.view', 'View payments', 'payments'],
  ['payments.record', 'Record payments', 'payments'],

  ['pharmacy.view', 'View pharmacy', 'pharmacy'],
  ['pharmacy.manage', 'Manage pharmacy', 'pharmacy'],
  ['dispensing.create', 'Create dispensing records', 'dispensing'],
  ['dispensing.update', 'Update dispensing records', 'dispensing'],
  ['inventory.view', 'View inventory', 'inventory'],
  ['inventory.create', 'Create inventory items', 'inventory'],
  ['inventory.update', 'Update inventory items', 'inventory'],

  ['lab.view', 'View laboratory', 'lab'],
  ['lab.manage', 'Manage laboratory', 'lab'],
  ['lab.orders.view', 'View laboratory orders', 'lab'],
  ['lab.orders.create', 'Create laboratory orders', 'lab'],
  ['lab.orders.update', 'Update laboratory orders', 'lab'],
  ['lab.reports.create', 'Create laboratory reports', 'lab'],
  ['lab.reports.update', 'Update laboratory reports', 'lab'],
  ['lab.catalogue.view', 'View laboratory test catalogue', 'lab'],
  ['lab.catalogue.manage', 'Manage laboratory test catalogue', 'lab'],
  ['lab.samples.collect', 'Collect laboratory samples', 'lab'],
  ['lab.samples.view', 'View laboratory samples', 'lab'],
  ['lab.samples.update', 'Update laboratory samples', 'lab'],
  ['lab.processing.update', 'Process laboratory samples', 'lab'],
  ['lab.results.view', 'View laboratory results', 'lab'],
  ['lab.results.create', 'Enter laboratory results', 'lab'],
  ['lab.results.update', 'Update draft laboratory results', 'lab'],
  ['lab.reports.view', 'View laboratory reports', 'lab'],
  ['lab.reports.submit', 'Submit laboratory reports for review', 'lab'],
  ['lab.reports.review', 'Approve or reject laboratory reports', 'lab'],
  ['lab.reports.finalize', 'Finalize approved laboratory reports', 'lab'],
  ['vitals.view', 'View patient vitals', 'vitals'],
  ['vitals.create', 'Record patient vitals', 'vitals'],

  ['employees.view', 'View employees', 'employees'],
  ['employees.create', 'Create / invite employees', 'employees'],
  ['employees.update', 'Update employees', 'employees'],
  ['employees.delete', 'Remove employees', 'employees'],
  ['employees.suspend', 'Suspend employees', 'employees'],

  ['roles.view', 'View roles', 'roles'],
  ['roles.create', 'Create roles', 'roles'],
  ['roles.update', 'Update roles', 'roles'],
  ['roles.delete', 'Delete roles', 'roles'],
  ['roles.assign_permissions', 'Assign role permissions', 'roles'],

  ['reports.view', 'View reports', 'reports'],
  ['reports.export', 'Export reports', 'reports'],
  ['audit.view', 'View clinic audit logs', 'audit'],

  ['services.view', 'View services and packages', 'services'],
  ['services.manage', 'Manage services and packages', 'services'],
  ['services.create', 'Create services', 'services'],
  ['services.update', 'Update services', 'services'],
  ['expenses.view', 'View expenses', 'expenses'],
  ['expenses.create', 'Create expenses', 'expenses'],
  ['expenses.update', 'Update expenses', 'expenses'],
  ['doctor_schedule.view', 'View doctor schedules', 'doctor_schedule'],
  ['doctor_schedule.manage', 'Manage doctor schedules', 'doctor_schedule'],
  ['website.view', 'View website settings', 'website'],
  ['website.manage', 'Manage clinic website', 'website'],

  ['clinic.settings.view', 'View clinic settings', 'clinic'],
  ['clinic.settings.update', 'Update clinic settings', 'clinic'],

  ['branches.view', 'View branches', 'branches'],
  ['branches.create', 'Create branches', 'branches'],
  ['branches.update', 'Update branches', 'branches'],
  ['branches.access_all', 'Access every branch of the clinic', 'branches'],

  ['subscription.view', 'View subscription', 'subscription'],
  ['subscription.manage', 'Manage subscription', 'subscription'],

  // platform level - can never be granted to a clinic role
  ['platform.clinics.view', 'View all clinics', 'platform'],
  ['platform.clinics.manage', 'Approve / suspend clinics', 'platform'],
  ['platform.settings.manage', 'Manage platform settings', 'platform'],
  ['platform.roles.manage', 'Manage platform roles & permissions', 'platform'],
  ['platform.subscriptions.view', 'View clinic subscriptions', 'platform'],
].map(([slug, name, module]) => ({ slug, name, module, description: name }));

const PLATFORM_MODULE = 'platform';
const CLINIC_PERMISSION_SLUGS = PERMISSIONS.filter((p) => p.module !== PLATFORM_MODULE).map((p) => p.slug);
const PLATFORM_PERMISSION_SLUGS = PERMISSIONS.filter((p) => p.module === PLATFORM_MODULE).map((p) => p.slug);

// The role matrix is a complete module/action grid. Define the missing cells
// as catalog permissions so every checkbox can be saved and enforced by the
// normal permission middleware. These are catalog entries only: no role gets
// them by default.
const permissionModules = [...new Set(PERMISSIONS.filter((p) => p.module !== PLATFORM_MODULE).map((p) => p.module))];
const permissionActions = [...new Set(PERMISSIONS.filter((p) => p.module !== PLATFORM_MODULE).map((p) => p.slug.slice(p.module.length + 1)))];
const knownPermissionSlugs = new Set(PERMISSIONS.map((p) => p.slug));
const MATRIX_PERMISSION_SLUGS = [];
for (const module of permissionModules) {
  for (const action of permissionActions) {
    const slug = `${module}.${action}`;
    if (knownPermissionSlugs.has(slug)) continue;
    const readableAction = action.replace(/[._]/g, ' ');
    const readableModule = module.replace(/[._]/g, ' ');
    const name = `Allow ${readableAction} in ${readableModule}`.slice(0, 120);
    PERMISSIONS.push({ slug, name, module, description: name });
    MATRIX_PERMISSION_SLUGS.push(slug);
    knownPermissionSlugs.add(slug);
  }
}

const SYSTEM_ROLES = [
  { slug: SYSTEM_ROLE.SUPER_ADMIN, name: 'Super Admin', scope: ROLE_SCOPE.PLATFORM, description: 'SaaS platform administrator' },
  { slug: SYSTEM_ROLE.PATIENT, name: 'Patient', scope: ROLE_SCOPE.PLATFORM, description: 'Patient-facing account identity' },
  { slug: SYSTEM_ROLE.CLINIC_OWNER, name: 'Clinic Owner', scope: ROLE_SCOPE.CLINIC, description: 'Owner of the clinic' },
  { slug: SYSTEM_ROLE.CLINIC_MANAGER, name: 'Clinic Manager', scope: ROLE_SCOPE.CLINIC, description: 'Runs day-to-day clinic operations' },
  { slug: SYSTEM_ROLE.BRANCH_MANAGER, name: 'Branch Manager', scope: ROLE_SCOPE.CLINIC, description: 'Manages assigned branch operations' },
  { slug: SYSTEM_ROLE.DOCTOR, name: 'Doctor', scope: ROLE_SCOPE.CLINIC, description: 'Consults patients and prescribes' },
  { slug: SYSTEM_ROLE.RECEPTIONIST, name: 'Receptionist', scope: ROLE_SCOPE.CLINIC, description: 'Front desk and appointments' },
  { slug: SYSTEM_ROLE.NURSE, name: 'Nurse', scope: ROLE_SCOPE.CLINIC, description: 'Nursing staff' },
  { slug: SYSTEM_ROLE.PHARMACIST, name: 'Pharmacist', scope: ROLE_SCOPE.CLINIC, description: 'Pharmacy staff' },
  { slug: SYSTEM_ROLE.LAB_TECHNICIAN, name: 'Lab Technician', scope: ROLE_SCOPE.CLINIC, description: 'Laboratory staff' },
  { slug: SYSTEM_ROLE.ACCOUNTANT, name: 'Accountant', scope: ROLE_SCOPE.CLINIC, description: 'Billing and finance' },
];

/** Default permission templates for system roles. */
const ROLE_TEMPLATES = {
  [SYSTEM_ROLE.SUPER_ADMIN]: PLATFORM_PERMISSION_SLUGS,
  [SYSTEM_ROLE.PATIENT]: [],
  // Owners receive clinic-wide operations access by default. Clinical changes
  // remain assigned to clinicians and can be granted explicitly per clinic.
  [SYSTEM_ROLE.CLINIC_OWNER]: CLINIC_PERMISSION_SLUGS.filter((slug) => ![
    'consultations.create', 'consultations.update', 'consultations.finalize',
    'medical_records.view', 'medical_records.create', 'medical_records.update', 'medical_records.history.view',
    'medical_records.documents.view', 'medical_records.documents.upload', 'medical_records.documents.delete', 'medical_records.documents.preview', 'medical_records.documents.archive', 'medical_records.documents.restore', 'medical_records.documents.release', 'medical_records.documents.audit.view', 'medical_records.documents.finalize',
    'prescriptions.view', 'prescriptions.create', 'prescriptions.update', 'prescriptions.delete',
    'vitals.view', 'vitals.create',
  ].includes(slug)),
  [SYSTEM_ROLE.CLINIC_MANAGER]: [
    'patients.view', 'patients.create', 'patients.update',
    'appointments.view', 'appointments.create', 'appointments.update', 'appointments.cancel',
    'billing.view', 'billing.create', 'billing.update',
    'payments.view', 'payments.record', 'expenses.view', 'expenses.create', 'expenses.update',
    'employees.view', 'employees.create', 'employees.update',
    'doctor_schedule.view', 'doctor_schedule.manage',
    'roles.view', 'reports.view', 'reports.export',
    'clinic.settings.view', 'branches.view', 'branches.create', 'branches.update', 'branches.access_all',
    'subscription.view', 'pharmacy.view', 'lab.view',
  ],
  [SYSTEM_ROLE.DOCTOR]: [
    'patients.view', 'patients.update',
    'appointments.view', 'appointments.update',
    'consultations.view', 'consultations.create', 'consultations.update', 'consultations.finalize',
    'medical_records.view', 'medical_records.history.view', 'medical_records.documents.view', 'medical_records.documents.preview', 'vitals.view',
    'prescriptions.view', 'prescriptions.create',
    'reports.view', 'lab.view', 'lab.orders.create', 'lab.orders.view', 'lab.catalogue.view', 'lab.reports.view', 'pharmacy.view',
    'queue.view', 'consultations.update', 'doctor_schedule.view',
  ],
  [SYSTEM_ROLE.RECEPTIONIST]: [
    'patients.view', 'patients.create', 'patients.update',
    'appointments.view', 'appointments.create', 'appointments.update', 'appointments.cancel', 'appointments.reschedule',
    'queue.view', 'queue.update',
    'billing.view',
  ],
  [SYSTEM_ROLE.NURSE]: ['patients.view', 'appointments.view', 'queue.view', 'queue.update', 'medical_records.history.view', 'medical_records.documents.view', 'medical_records.documents.preview', 'vitals.view', 'vitals.create'],
  [SYSTEM_ROLE.PHARMACIST]: ['patients.view', 'prescriptions.view', 'pharmacy.view', 'pharmacy.manage', 'inventory.view', 'inventory.create', 'inventory.update', 'dispensing.create', 'dispensing.update'],
  [SYSTEM_ROLE.LAB_TECHNICIAN]: ['lab.view', 'lab.orders.view', 'lab.orders.update', 'lab.catalogue.view', 'lab.samples.view', 'lab.samples.collect', 'lab.samples.update', 'lab.processing.update', 'lab.results.view', 'lab.results.create', 'lab.results.update', 'lab.reports.view', 'lab.reports.create', 'lab.reports.update', 'lab.reports.submit'],
  [SYSTEM_ROLE.ACCOUNTANT]: [
    'patients.view', 'billing.view', 'billing.create', 'billing.update',
    'payments.view', 'payments.record', 'expenses.view', 'expenses.create', 'expenses.update', 'reports.view', 'reports.export', 'subscription.view',
  ],
  [SYSTEM_ROLE.BRANCH_MANAGER]: ['branches.view', 'branches.update', 'employees.view', 'appointments.view', 'appointments.create', 'appointments.update', 'appointments.cancel', 'queue.view', 'queue.update'],
};

module.exports = {
  PERMISSIONS,
  SYSTEM_ROLES,
  ROLE_TEMPLATES,
  PLATFORM_MODULE,
  CLINIC_PERMISSION_SLUGS,
  PLATFORM_PERMISSION_SLUGS,
  MATRIX_PERMISSION_SLUGS,
};
