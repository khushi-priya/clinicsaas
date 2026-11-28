import { Navigate, Route, Routes } from 'react-router-dom';
import { authRoutes } from './AuthRoutes';
import { protectedRoutes } from './ProtectedRoutes';
import { roleRoutes } from './RoleRoutes';
import Unauthorized from '../pages/errors/Unauthorized';
import AccountSuspended from '../pages/errors/AccountSuspended';
import SessionExpired from '../pages/errors/SessionExpired';
import NotFound from '../pages/errors/NotFound';
import ClinicWebsite from '../pages/public/ClinicWebsite';
import PublicHome from '../pages/public/PublicHome';
import PublicDocument from '../pages/public/PublicDocument';
import DoctorProfile from '../pages/public/DoctorProfile';

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<PublicHome />} />
      <Route path="/privacy" element={<PublicDocument type="privacy" />} />
      <Route path="/terms" element={<PublicDocument type="terms" />} />
      <Route path="/help" element={<PublicDocument type="help" />} />
      <Route path="/clinic-profile/:slug" element={<ClinicWebsite />} />
      <Route path="/clinic/:slug/doctors/:membershipId" element={<DoctorProfile />} />
      <Route path="/clinic/:slug" element={<ClinicWebsite />} />
      {authRoutes()}
      {protectedRoutes()}
      {roleRoutes()}
      <Route path="/verify-otp-email" element={<Navigate to="/verify-email" replace />} />
      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="/account-suspended" element={<AccountSuspended />} />
      <Route path="/session-expired" element={<SessionExpired />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
