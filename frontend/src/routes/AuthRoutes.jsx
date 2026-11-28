import { Navigate, Route } from 'react-router-dom';
import { PublicOnlyRoute } from '../components/common/ProtectedRoute';
import Login from '../pages/auth/Login';
import PatientLogin from '../pages/auth/PatientLogin';
import ForgotPassword from '../pages/auth/ForgotPassword';
import VerifyOTP from '../pages/auth/VerifyOTP';
import ResetPassword from '../pages/auth/ResetPassword';
import AcceptInvitation from '../pages/auth/AcceptInvitation';
import ClinicRegistration from '../pages/registration/ClinicRegistration';
import PatientRegistration from '../pages/registration/PatientRegistration';

const publicOnly = (el) => <PublicOnlyRoute>{el}</PublicOnlyRoute>;

/** Public (unauthenticated) routes. Called as a function so <Routes> sees plain <Route> elements. */
export const authRoutes = () => (
  <>
    <Route path="/login" element={publicOnly(<Login />)} />
    <Route path="/admin/login" element={<Navigate to="/login" replace />} />
    <Route path="/patient/login" element={publicOnly(<PatientLogin />)} />
    <Route path="/register/clinic" element={publicOnly(<ClinicRegistration />)} />
    <Route path="/patient/register" element={publicOnly(<PatientRegistration />)} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/patient/forgot-password" element={<ForgotPassword />} />
    <Route path="/verify-otp" element={<VerifyOTP />} />
    <Route path="/patient/verify-otp" element={<VerifyOTP />} />
    <Route path="/reset-password" element={<ResetPassword />} />
    <Route path="/patient/reset-password" element={<ResetPassword />} />
    <Route path="/accept-invitation" element={<AcceptInvitation />} />
  </>
);
