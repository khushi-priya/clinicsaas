// Convenience only. The backend computes dashboardPath; this is a fallback when it is absent.
// This is NOT a security boundary - every API endpoint authorises independently on the server.
const BY_ROLE = {
  clinic_owner: '/clinic/dashboard',
  clinic_manager: '/clinic/dashboard',
  branch_manager: '/branch/dashboard',
  doctor: '/doctor/dashboard',
  receptionist: '/reception/dashboard',
  nurse: '/nurse/dashboard',
  pharmacist: '/pharmacist/dashboard',
  lab_technician: '/lab/dashboard',
  accountant: '/accountant/dashboard',
};

export function dashboardFor(auth) {
  if (!auth) return '/login';
  if (auth.dashboardPath) return auth.dashboardPath;
  if (auth.isSuperAdmin || auth.platformRoles?.includes('super_admin')) return '/super-admin/dashboard';
  if (auth.portal === 'admin') return '/super-admin/dashboard';
  if (auth.portal === 'patient') return '/patient/dashboard';
  if (auth.requiresClinicSelection) return '/select-clinic';
  const slug = auth.activeMembership?.roleSlug;
  return slug ? BY_ROLE[slug] || '/custom/dashboard' : '/unauthorized';
}
