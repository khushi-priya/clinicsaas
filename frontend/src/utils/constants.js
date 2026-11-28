export const PORTAL = { STAFF: 'staff', ADMIN: 'admin', PATIENT: 'patient' };

export const LOGIN_PATH = { staff: '/login', admin: '/login', patient: '/patient/login' };

export const EMPLOYMENT_TYPES = [
  { value: '', label: 'Not specified' },
  { value: 'full_time', label: 'Full time' },
  { value: 'part_time', label: 'Part time' },
  { value: 'contract', label: 'Contract' },
  { value: 'visiting', label: 'Visiting' },
  { value: 'intern', label: 'Intern' },
];

export const GENDERS = [
  { value: '', label: 'Prefer not to say' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
];

export const MODULE_LABELS = {
  patients: 'Patients', appointments: 'Appointments', queue: 'Queue', consultations: 'Consultations', prescriptions: 'Prescriptions',
  billing: 'Billing', pharmacy: 'Pharmacy', lab: 'Laboratory', employees: 'Employees', roles: 'Roles & permissions',
  reports: 'Reports', clinic: 'Clinic settings', branches: 'Branches', subscription: 'Subscription', payments: 'Payments',
  dispensing: 'Dispensing', inventory: 'Inventory', vitals: 'Vitals', expenses: 'Expenses', doctor_schedule: 'Doctor schedule', website: 'Website',
};
