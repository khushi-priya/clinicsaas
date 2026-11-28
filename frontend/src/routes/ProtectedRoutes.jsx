import { Navigate, Route } from 'react-router-dom';
import ProtectedRoute from '../components/common/ProtectedRoute';
import LoadingSpinner from '../components/common/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import AdminLayout from '../layouts/AdminLayout';
import ClinicLayout from '../layouts/ClinicLayout';
import PatientLayout from '../layouts/PatientLayout';
import SelectClinic from '../pages/auth/SelectClinic';
import ChangePassword from '../pages/auth/ChangePassword';
import VerifyEmail from '../pages/auth/VerifyEmail';
import VerifyMobile from '../pages/auth/VerifyMobile';
import SuperAdminDashboard from '../pages/admin/SuperAdminDashboard';
import AdminSecurity from '../pages/admin/AdminSecurity';
import SuperAdminClinics from '../pages/admin/SuperAdminClinics';
import ClinicCategories from '../pages/admin/ClinicCategories';
import UsersManagement from '../pages/admin/UsersManagement';
import ClinicStaffManagement from '../pages/admin/ClinicStaffManagement';
import PatientManagement from '../pages/admin/PatientManagement';
import { AuditLogs, BranchAdministration, ClinicSupport, FinanceManagement, PlatformModules, PlatformReports, SubscriptionPlans, Subscriptions, SupportManagement } from '../pages/admin/PlatformOperations';
import PatientPortal from '../pages/dashboards/PatientPortal';

/** Account pages (change password / verify contact) are shared; the layout follows the signed-in portal. */
function AccountLayout() {
  const { auth, loading } = useAuth();
  if (loading) return <LoadingSpinner fullScreen />;
  if (!auth) return <Navigate to="/login" replace />;
  if (auth.portal === 'staff' && auth.requiresClinicSelection) return <Navigate to="/select-clinic" replace />;
  const Layout = auth.portal === 'admin' ? AdminLayout : auth.portal === 'patient' ? PatientLayout : ClinicLayout;
  return <Layout />;
}

export const protectedRoutes = () => (
  <>
    <Route path="/select-clinic" element={<SelectClinic />} />

    <Route element={<AccountLayout />}>
      <Route path="/change-password" element={<ChangePassword />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/verify-mobile" element={<VerifyMobile />} />
    </Route>

    <Route element={<ProtectedRoute portal="admin"><AdminLayout /></ProtectedRoute>}>
      <Route path="/admin/dashboard" element={<Navigate to="/super-admin/dashboard" replace />} />
      <Route path="/super-admin/dashboard" element={<SuperAdminDashboard />} />
      <Route path="/super-admin/clinic-requests" element={<SuperAdminClinics mode="requests" />} />
      <Route path="/super-admin/clinics" element={<SuperAdminClinics mode="all" />} />
      <Route path="/super-admin/clinics/approved" element={<SuperAdminClinics mode="approved" />} />
      <Route path="/super-admin/clinics/rejected" element={<SuperAdminClinics mode="rejected" />} />
      <Route path="/super-admin/clinics/suspended" element={<SuperAdminClinics mode="suspended" />} />
      <Route path="/super-admin/security" element={<AdminSecurity />} />
      <Route path="/super-admin/categories" element={<ClinicCategories />} />
      <Route path="/super-admin/users" element={<UsersManagement />} />
      <Route path="/super-admin/staff" element={<ClinicStaffManagement />} />
      <Route path="/super-admin/patients" element={<PatientManagement />} />
      <Route path="/super-admin/plans" element={<SubscriptionPlans />} />
      <Route path="/super-admin/subscriptions" element={<Subscriptions />} />
      <Route path="/super-admin/modules" element={<PlatformModules />} />
      <Route path="/super-admin/finance" element={<FinanceManagement />} />
      <Route path="/super-admin/branches" element={<BranchAdministration />} />
      <Route path="/super-admin/reports" element={<PlatformReports />} />
      <Route path="/super-admin/support" element={<SupportManagement />} />
      <Route path="/super-admin/audit-logs" element={<AuditLogs />} />
    </Route>

    <Route element={<ProtectedRoute portal="staff"><ClinicLayout /></ProtectedRoute>}>
      <Route path="/clinic/support" element={<ClinicSupport />} />
    </Route>

    <Route element={<ProtectedRoute portal="patient"><PatientLayout /></ProtectedRoute>}>
      <Route path="/patient/dashboard" element={<PatientPortal section="dashboard" />} />
      <Route path="/patient/appointments" element={<PatientPortal section="appointments" />} />
      <Route path="/patient/medical-records" element={<PatientPortal section="records" />} />
      <Route path="/patient/invoices" element={<PatientPortal section="invoices" />} />
      <Route path="/patient/profile" element={<PatientPortal section="profile" />} />
      <Route path="/patient/clinics" element={<PatientPortal section="clinics" />} />
      <Route path="/patient/doctors" element={<PatientPortal section="doctors" />} />
      <Route path="/patient/book-appointment" element={<PatientPortal section="book" />} />
    </Route>
  </>
);
